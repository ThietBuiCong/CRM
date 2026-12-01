using CRM.Api.DTOs.Billing;

namespace CRM.Api.Business.Interface;

public interface IBillingService
{
    Task<IReadOnlyList<BillingPlanResponse>> GetPlansAsync(CancellationToken cancellationToken);
    Task<BillingAccountResponse> GetAccountAsync(Guid userId, CancellationToken cancellationToken);
    Task<BillingAccountResponse> PurchasePlanAsync(Guid userId, long billingTypeId, string cardLast4, string otpCode, CancellationToken cancellationToken);
    Task<BillingPolicy> GetPolicyForUserAsync(Guid userId, CancellationToken cancellationToken);
    Task<BillingPolicy> GetPolicyForWorkspaceAsync(Guid workspaceId, CancellationToken cancellationToken);
}

public sealed record BillingPolicy(
    string PlanName,
    long? BillingTypeId,
    int? WorkspaceLimit,
    int? MemberLimit,
    bool CanArchiveWorkspaces);

public sealed class BillingOperationException(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}
