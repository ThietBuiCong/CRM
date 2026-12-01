using System.ComponentModel.DataAnnotations;

namespace CRM.Api.DTOs.Billing;

/// <summary>Billing plan available for purchase.</summary>
public sealed record BillingPlanResponse(long Id, string Name, decimal Price);

/// <summary>Current billing state and workspace entitlements for an account.</summary>
public sealed record BillingAccountResponse(
    long? BillingTypeId,
    string PlanName,
    bool IsActive,
    DateTimeOffset? ExpiresAt,
    string? PaymentMethod,
    string? CardNumber,
    int? WorkspaceLimit,
    int? MemberLimit,
    bool CanArchiveWorkspaces,
    bool CanPurchaseGold,
    bool CanPurchasePremium);

/// <summary>Request to activate a 30-day local card-mode plan using an authenticator OTP.</summary>
public sealed record PurchaseBillingPlanRequest
{
    [Range(1, 2)]
    public required long BillingTypeId { get; init; }

    [Required, RegularExpression("^[0-9]{4}$")]
    public required string CardLast4 { get; init; }

    [Required, RegularExpression("^[0-9]{6}$")]
    public required string OtpCode { get; init; }
}
