using System.Security.Cryptography;
using CRM.Api.Business.Interface;
using CRM.Api.Data;
using CRM.Api.DTOs.Billing;
using CRM.Api.Models;
using CRM.Api.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace CRM.Api.Business.Services;

public sealed class BillingService(CrmDbContext db, IDataProtectionProvider protectionProvider) : IBillingService
{
    private readonly IDataProtector otpProtector = protectionProvider.CreateProtector("CRM.Api.UserOtp.v1");

    public async Task<IReadOnlyList<BillingPlanResponse>> GetPlansAsync(CancellationToken cancellationToken) =>
        await db.BillingTypes.AsNoTracking()
            .Where(x => x.id == 1 || x.id == 2)
            .OrderBy(x => x.id)
            .Select(x => new BillingPlanResponse(x.id, x.name ?? string.Empty, x.price ?? 0m))
            .ToListAsync(cancellationToken);

    public async Task<BillingAccountResponse> GetAccountAsync(Guid userId, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        await db.Payments
            .Where(x => x.user_id == userId && x.is_active == true && x.expired_at <= now)
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.is_active, false), cancellationToken);

        var payment = await db.Payments.AsNoTracking()
            .SingleOrDefaultAsync(x => x.user_id == userId, cancellationToken);
        var activePlanId = IsActive(payment, now) ? payment!.type : null;
        var policy = GetPolicy(activePlanId);
        return new BillingAccountResponse(
            activePlanId,
            policy.PlanName,
            activePlanId is not null,
            activePlanId is not null && payment!.expired_at is DateTime expiresAt ? AsUtcOffset(expiresAt) : null,
            payment?.payment_method,
            MaskCardNumber(payment?.card_number),
            policy.WorkspaceLimit,
            policy.MemberLimit,
            policy.CanArchiveWorkspaces,
            activePlanId != 1 && activePlanId != 2,
            activePlanId != 2);
    }

    public async Task<BillingAccountResponse> PurchasePlanAsync(
        Guid userId,
        long billingTypeId,
        string cardLast4,
        string otpCode,
        CancellationToken cancellationToken)
    {
        if (billingTypeId is not 1 and not 2)
            throw new BillingOperationException(StatusCodes.Status400BadRequest, "Gói thanh toán không hợp lệ.");
        if (cardLast4.Length != 4 || cardLast4.Any(character => character is < '0' or > '9'))
            throw new BillingOperationException(StatusCodes.Status400BadRequest, "Số thẻ không hợp lệ.");

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await LockUserAsync(userId, cancellationToken);
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
            throw new BillingOperationException(StatusCodes.Status404NotFound, "Không tìm thấy tài khoản.");
        if (user.OtpSecret is null)
            throw new BillingOperationException(StatusCodes.Status409Conflict, "Hãy thiết lập OTP Authenticator trước khi thanh toán.");

        var planExists = await db.BillingTypes.AnyAsync(x => x.id == billingTypeId, cancellationToken);
        if (!planExists)
            throw new BillingOperationException(StatusCodes.Status503ServiceUnavailable,
                "Thiếu gói thanh toán trong bảng type_of_billing. Cần cấu hình bản ghi có id 1 và id 2.");

        var now = DateTime.UtcNow;
        var payment = await db.Payments.SingleOrDefaultAsync(x => x.user_id == userId, cancellationToken);
        var currentPlanId = IsActive(payment, now) ? payment!.type : null;
        if (currentPlanId == billingTypeId)
            throw new BillingOperationException(StatusCodes.Status409Conflict, "Tài khoản đã đăng ký gói này.");
        if (currentPlanId == 2 || (currentPlanId == 1 && billingTypeId != 2))
            throw new BillingOperationException(StatusCodes.Status409Conflict, "Chỉ có thể nâng cấp lên gói cao hơn.");

        string otpSecret;
        try
        {
            otpSecret = otpProtector.Unprotect(user.OtpSecret);
        }
        catch (CryptographicException)
        {
            throw new BillingOperationException(StatusCodes.Status500InternalServerError,
                "Không giải mã được secret OTP đã lưu. Backend có thể đang dùng Data Protection key ring khác hoặc key ring đã mất. Hãy dùng chung key ring (ApplicationName: CRM.Api) trên mọi backend instance và khôi phục key ring cũ; nếu key đã mất, cần thiết lập lại OTP có kiểm soát.");
        }
        if (!TotpService.TryVerify(otpSecret, otpCode, DateTimeOffset.UtcNow, out var matchedStep))
            throw new BillingOperationException(StatusCodes.Status400BadRequest, "Mã OTP không hợp lệ.");
        if (matchedStep <= (user.OtpLastUsedStep ?? -1))
            throw new BillingOperationException(StatusCodes.Status409Conflict, "Mã OTP đã được sử dụng.");

        var expiresAt = now.AddDays(30);
        if (payment is null)
        {
            payment = new payment
            {
                id = Guid.NewGuid(),
                user_id = userId,
                created_at = now,
                payment_method = "card",
                card_number = $"****{cardLast4}",
                type = billingTypeId,
                expired_at = expiresAt,
                is_active = true
            };
            db.Payments.Add(payment);
        }
        else
        {
            payment.created_at = now;
            payment.payment_method = "card";
            payment.card_number = $"****{cardLast4}";
            payment.type = billingTypeId;
            payment.expired_at = expiresAt;
            payment.is_active = true;
        }

        user.OtpLastUsedStep = matchedStep;
        user.UpdateAt = now;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return await GetAccountAsync(userId, cancellationToken);
    }

    public async Task<BillingPolicy> GetPolicyForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var activePlanId = await db.Payments.AsNoTracking()
            .Where(x => x.user_id == userId && x.is_active == true && x.expired_at > now)
            .Select(x => x.type)
            .SingleOrDefaultAsync(cancellationToken);
        return GetPolicy(activePlanId);
    }

    public async Task<BillingPolicy> GetPolicyForWorkspaceAsync(Guid workspaceId, CancellationToken cancellationToken)
    {
        var ownerId = await db.Workspaces.AsNoTracking()
            .Where(x => x.Id == workspaceId)
            .Select(x => (Guid?)x.CreatedBy)
            .SingleOrDefaultAsync(cancellationToken);
        if (ownerId is null)
            throw new BillingOperationException(StatusCodes.Status404NotFound, "Không tìm thấy workspace.");
        return await GetPolicyForUserAsync(ownerId.Value, cancellationToken);
    }

    private async System.Threading.Tasks.Task LockUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM users WHERE id = {userId} FOR UPDATE", cancellationToken);
        if (!await db.Users.AnyAsync(x => x.Id == userId, cancellationToken))
            throw new BillingOperationException(StatusCodes.Status404NotFound, "Không tìm thấy tài khoản.");
    }

    private static bool IsActive(payment? payment, DateTime now) =>
        payment?.is_active == true
        && payment.type is not null
        && payment.expired_at is DateTime expiresAt
        && expiresAt > now;

    private static string? MaskCardNumber(string? cardNumber)
    {
        if (string.IsNullOrWhiteSpace(cardNumber))
            return null;
        var digits = new string(cardNumber.Where(character => character is >= '0' and <= '9').ToArray());
        return digits.Length >= 4 ? $"****{digits[^4..]}" : null;
    }

    private static BillingPolicy GetPolicy(long? billingTypeId) => billingTypeId switch
    {
        1 => new BillingPolicy("Gold", 1, null, 10, false),
        2 => new BillingPolicy("Premium", 2, null, null, true),
        _ => new BillingPolicy("Thường", null, 2, 3, false)
    };

    private static DateTimeOffset AsUtcOffset(DateTime value) =>
        new(DateTime.SpecifyKind(value, DateTimeKind.Utc));
}
