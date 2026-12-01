using System.Security.Claims;
using CRM.Api.Business.Interface;
using CRM.Api.DTOs.Billing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CRM.Api.Controllers;

/// <summary>Reads public plans and authenticated billing status, and activates plans after OTP verification.</summary>
[ApiController]
[Authorize]
[Route("api/billing")]
public sealed class BillingController(IBillingService billing) : ControllerBase
{
    /// <summary>Lists the configured Gold and Premium plans.</summary>
    [HttpGet("plans")]
    [AllowAnonymous]
    [ProducesResponseType<IReadOnlyList<BillingPlanResponse>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPlans(CancellationToken cancellationToken) =>
        Ok(await billing.GetPlansAsync(cancellationToken));

    /// <summary>Returns the current user's plan, expiry date, and workspace limits.</summary>
    [HttpGet("me")]
    [ProducesResponseType<BillingAccountResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAccount(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        return Ok(await billing.GetAccountAsync(userId, cancellationToken));
    }

    /// <summary>Records a 30-day card-mode plan after validating a one-time authenticator code.</summary>
    [HttpPost("purchase")]
    [EnableRateLimiting("otp")]
    [ProducesResponseType<BillingAccountResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Purchase(
        PurchaseBillingPlanRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        try
        {
            return Ok(await billing.PurchasePlanAsync(
                userId, request.BillingTypeId, request.CardLast4, request.OtpCode, cancellationToken));
        }
        catch (BillingOperationException exception)
        {
            return StatusCode(exception.StatusCode, new { message = exception.Message });
        }
    }

    private bool TryGetCurrentUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);
}
