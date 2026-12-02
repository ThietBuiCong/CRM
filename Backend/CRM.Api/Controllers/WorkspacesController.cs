using System.Security.Claims;
using System.Security.Cryptography;
using CRM.Api.Data;
using CRM.Api.Business.Interface;
using CRM.Api.DTOs.Reports;
using CRM.Api.Models;
using CRM.Api.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CRM.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/workspaces")]
public sealed class WorkspacesController(CrmDbContext db, IBillingService billing) : ControllerBase
{
    [HttpPost("personal")]
    public async Task<IActionResult> EnsurePersonalWorkspace(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM users WHERE id = {userId} FOR UPDATE", cancellationToken);
        if (!await db.Users.AnyAsync(x => x.Id == userId, cancellationToken))
            return Unauthorized();

        var existing = await db.Workspaces.AsNoTracking()
            .Where(x => !x.IsArchived && x.WorkspaceMembers.Any(member => member.UserId == userId))
            .OrderBy(x => x.Name).ThenBy(x => x.Id)
            .FirstOrDefaultAsync(cancellationToken);
        if (existing is not null)
        {
            await transaction.CommitAsync(cancellationToken);
            return Ok(ToResponse(existing));
        }

        var policy = await billing.GetPolicyForUserAsync(userId, cancellationToken);
        var ownedCount = await db.Workspaces.CountAsync(
            x => x.CreatedBy == userId && !x.IsArchived, cancellationToken);
        if (policy.WorkspaceLimit is int workspaceLimit && ownedCount >= workspaceLimit)
            return PaymentRequired("Gói thường giới hạn 2 workspace. Hãy nâng cấp để tạo thêm workspace.");

        var now = DateTime.UtcNow;
        var workspace = new Workspace
        {
            Id = Guid.NewGuid(), Name = "Không gian cá nhân", CreatedBy = userId,
            CreatedAt = now, UpdatedAt = now
        };
        db.Workspaces.Add(workspace);
        db.WorkspaceMembers.Add(new WorkspaceMember
        {
            Id = Guid.NewGuid(), WorkspaceId = workspace.Id, UserId = userId,
            Role = "owner", JoinedAt = now
        });
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = workspace.Id }, ToResponse(workspace));
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateWorkspaceRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 150)
            return BadRequest(new { message = "Name is required and must be at most 150 characters." });
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM users WHERE id = {userId} FOR UPDATE", cancellationToken);
        if (!await db.Users.AnyAsync(x => x.Id == userId, cancellationToken))
            return Unauthorized();
        var policy = await billing.GetPolicyForUserAsync(userId, cancellationToken);
        var ownedCount = await db.Workspaces.CountAsync(
            x => x.CreatedBy == userId && !x.IsArchived, cancellationToken);
        if (policy.WorkspaceLimit is int workspaceLimit && ownedCount >= workspaceLimit)
            return PaymentRequired("Gói thường giới hạn 2 workspace. Hãy nâng cấp để tạo thêm workspace.");

        var now = DateTime.UtcNow;
        var workspace = new Workspace
        {
            Id = Guid.NewGuid(), Name = request.Name.Trim(), Description = request.Description,
            CreatedBy = userId, CreatedAt = now, UpdatedAt = now
        };
        db.Workspaces.Add(workspace);
        db.WorkspaceMembers.Add(new WorkspaceMember
        {
            Id = Guid.NewGuid(), WorkspaceId = workspace.Id, UserId = userId, Role = "owner", JoinedAt = now
        });
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = workspace.Id }, ToResponse(workspace));
    }

    [HttpGet]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var items = await db.Workspaces.AsNoTracking()
            .Where(x => !x.IsArchived && x.WorkspaceMembers.Any(member => member.UserId == userId))
            .OrderBy(x => x.Name)
            .Select(x => new WorkspaceResponse(x.Id, x.Name, x.Description, x.CreatedBy, x.CreatedAt, x.UpdatedAt,
                x.CreatedBy == userId ? "owner" :
                    x.WorkspaceMembers.Where(member => member.UserId == userId).Select(member => member.Role).First(), false))
            .ToListAsync(cancellationToken);
        return Ok(items);
    }

    [HttpGet("archived")]
    public async Task<IActionResult> GetArchived(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var items = await db.Workspaces.AsNoTracking()
            .Where(x => x.IsArchived && x.WorkspaceMembers.Any(member => member.UserId == userId
                && (member.Role == "owner" || x.CreatedBy == userId)))
            .OrderBy(x => x.Name)
            .Select(x => new WorkspaceResponse(x.Id, x.Name, x.Description, x.CreatedBy, x.CreatedAt, x.UpdatedAt,
                "owner", true))
            .ToListAsync(cancellationToken);
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var workspace = await db.Workspaces.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == id && !x.IsArchived
                && x.WorkspaceMembers.Any(member => member.UserId == userId), cancellationToken);
        if (workspace is null)
            return NotFound();
        var role = await db.WorkspaceMembers.Where(x => x.WorkspaceId == id && x.UserId == userId)
            .Select(x => x.Role).SingleAsync(cancellationToken);
        return Ok(ToResponse(workspace, workspace.CreatedBy == userId ? "owner" : role));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateWorkspaceRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 150)
            return BadRequest(new { message = "Name is required and must be at most 150 characters." });
        if (!await IsWorkspaceAdmin(id, userId, cancellationToken))
            return NotFound();
        var workspace = await db.Workspaces.SingleOrDefaultAsync(x => x.Id == id && !x.IsArchived, cancellationToken);
        if (workspace is null)
            return NotFound();
        workspace.Name = request.Name.Trim();
        workspace.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        workspace.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(workspace));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsWorkspaceAdmin(id, userId, cancellationToken))
            return NotFound();
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM workspaces WHERE id = {id} FOR UPDATE", cancellationToken);
        var workspace = await db.Workspaces.SingleOrDefaultAsync(x => x.Id == id && !x.IsArchived, cancellationToken);
        if (workspace is null)
            return NotFound();
        var policy = await billing.GetPolicyForUserAsync(workspace.CreatedBy, cancellationToken);
        if (policy.CanArchiveWorkspaces)
        {
            workspace.IsArchived = true;
            workspace.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
        else
        {
            await PermanentlyDeleteWorkspaceAsync(id, cancellationToken);
        }
        await transaction.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/restore")]
    public async Task<IActionResult> Restore(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await WorkspaceAccess.IsOwnerAsync(db, id, userId, includeArchived: true, cancellationToken: cancellationToken))
            return NotFound();
        var workspace = await db.Workspaces.SingleOrDefaultAsync(x => x.Id == id && x.IsArchived, cancellationToken);
        if (workspace is null)
            return NotFound();
        var policy = await billing.GetPolicyForUserAsync(workspace.CreatedBy, cancellationToken);
        if (!policy.CanArchiveWorkspaces)
            return PaymentRequired("Chỉ gói Premium mới có thể khôi phục workspace đã lưu trữ.");
        workspace.IsArchived = false;
        workspace.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(workspace));
    }

    [HttpGet("{id:guid}/members")]
    public async Task<IActionResult> GetMembers(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsMember(id, userId, cancellationToken))
            return NotFound();
        var items = await db.WorkspaceMembers.AsNoTracking().Where(x => x.WorkspaceId == id)
            .OrderBy(x => x.User.FullName)
            .Select(x => new WorkspaceMemberResponse(x.UserId, x.User.Email, x.User.FullName,
                x.User.AvatarUrl, x.Role, x.JoinedAt, x.UserId == x.Workspace.CreatedBy))
            .ToListAsync(cancellationToken);
        return Ok(items);
    }

    [HttpGet("{id:guid}/statistics")]
    public async Task<IActionResult> Statistics(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsMember(id, userId, cancellationToken))
            return NotFound();
        return Ok(new
        {
            members = await db.WorkspaceMembers.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            companies = await db.Companies.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            contacts = await db.Contacts.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            pipelines = await db.Pipelines.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            opportunities = await db.Opportunities.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            tasks = await db.Tasks.CountAsync(x => x.WorkspaceId == id, cancellationToken),
            events = await db.CalendarEvents.CountAsync(x => x.WorkspaceId == id, cancellationToken)
        });
    }

    /// <summary>Returns current sales and task statistics for a workspace member.</summary>
    [HttpGet("{id:guid}/report")]
    [ProducesResponseType<WorkspaceReportResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Report(Guid id, [FromServices] IWorkspaceReportService reports, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsMember(id, userId, cancellationToken))
            return NotFound();
        return Ok(await reports.GetAsync(id, cancellationToken));
    }

    [HttpPost("{workspaceId:guid}/members")]
    public async Task<IActionResult> AddMember(Guid workspaceId, AddWorkspaceMemberRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
            return Unauthorized();
        if (!await IsWorkspaceAdmin(workspaceId, currentUserId, cancellationToken))
            return NotFound();
        var role = NormalizeRole(request.Role);
        if (role is null)
            return BadRequest(new { message = "Role must be editor or viewer." });

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM workspaces WHERE id = {workspaceId} FOR UPDATE", cancellationToken);
        if (!await db.Workspaces.AnyAsync(x => x.Id == workspaceId && !x.IsArchived, cancellationToken))
            return NotFound();
        if (await db.WorkspaceMembers.AnyAsync(
                x => x.WorkspaceId == workspaceId && x.UserId == request.UserId, cancellationToken))
            return Conflict(new { message = "User is already a workspace member." });

        var policy = await billing.GetPolicyForWorkspaceAsync(workspaceId, cancellationToken);
        var now = DateTime.UtcNow;
        var reservedSeats = await db.WorkspaceMembers.CountAsync(x => x.WorkspaceId == workspaceId, cancellationToken)
            + await db.WorkspaceInvitations.CountAsync(
                x => x.WorkspaceId == workspaceId && x.Status == "pending" && x.ExpiresAt > now,
                cancellationToken);
        if (policy.MemberLimit is int memberLimit && reservedSeats >= memberLimit)
            return PaymentRequired($"Workspace đã đạt giới hạn {memberLimit} thành viên của gói {policy.PlanName}. Hãy nâng cấp gói.");

        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == request.UserId, cancellationToken);
        if (user is null)
            return NotFound();
        var member = new WorkspaceMember
        {
            Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = request.UserId,
            Role = role, JoinedAt = now
        };
        db.WorkspaceMembers.Add(member);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Created($"/api/workspaces/{workspaceId}/members/{user.Id}",
            new WorkspaceMemberResponse(user.Id, user.Email, user.FullName, user.AvatarUrl, member.Role,
                member.JoinedAt, false));
    }

    [HttpGet("{workspaceId:guid}/members/me")]
    public async Task<IActionResult> GetMyMembership(Guid workspaceId, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var item = await db.WorkspaceMembers.AsNoTracking()
            .Where(x => x.WorkspaceId == workspaceId && x.UserId == userId && !x.Workspace.IsArchived)
            .Select(x => new WorkspaceMemberResponse(x.UserId, x.User.Email, x.User.FullName,
                x.User.AvatarUrl, x.Role, x.JoinedAt, x.UserId == x.Workspace.CreatedBy))
            .SingleOrDefaultAsync(cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpGet("{workspaceId:guid}/members/{userId:guid}")]
    public async Task<IActionResult> GetMember(Guid workspaceId, Guid userId, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
            return Unauthorized();
        if (!await IsMember(workspaceId, currentUserId, cancellationToken))
            return NotFound();
        var member = await db.WorkspaceMembers.AsNoTracking()
            .Where(x => x.WorkspaceId == workspaceId && x.UserId == userId)
            .Select(x => new WorkspaceMemberResponse(x.UserId, x.User.Email, x.User.FullName,
                x.User.AvatarUrl, x.Role, x.JoinedAt, x.UserId == x.Workspace.CreatedBy))
            .SingleOrDefaultAsync(cancellationToken);
        return member is null ? NotFound() : Ok(member);
    }

    [HttpPut("{workspaceId:guid}/members/{userId:guid}/role")]
    public async Task<IActionResult> UpdateRole(Guid workspaceId, Guid userId, UpdateWorkspaceMemberRoleRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
            return Unauthorized();
        if (!await IsWorkspaceAdmin(workspaceId, currentUserId, cancellationToken))
            return NotFound();
        var role = NormalizeRole(request.Role);
        if (role is null)
            return BadRequest(new { message = "Role must be editor or viewer. A workspace owner cannot be assigned to another member." });
        var workspace = await db.Workspaces.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == workspaceId && !x.IsArchived, cancellationToken);
        if (workspace is null)
            return NotFound();
        var member = await db.WorkspaceMembers.SingleOrDefaultAsync(x => x.WorkspaceId == workspaceId && x.UserId == userId, cancellationToken);
        if (member is null)
            return NotFound();
        if (userId == workspace.CreatedBy || member.Role == "owner")
            return Conflict(new { message = "The workspace creator/owner role cannot be changed." });
        member.Role = role;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(new { userId, workspaceId, role });
    }

    [HttpDelete("{workspaceId:guid}/members/{userId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid workspaceId, Guid userId, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
            return Unauthorized();
        if (!await IsMember(workspaceId, currentUserId, cancellationToken))
            return NotFound();
        var isSelf = currentUserId == userId;
        if (!isSelf && !await IsWorkspaceAdmin(workspaceId, currentUserId, cancellationToken))
            return NotFound();
        var member = await db.WorkspaceMembers.SingleOrDefaultAsync(x => x.WorkspaceId == workspaceId && x.UserId == userId, cancellationToken);
        if (member is null)
            return NotFound();
        var creatorId = await db.Workspaces.Where(x => x.Id == workspaceId)
            .Select(x => (Guid?)x.CreatedBy).SingleOrDefaultAsync(cancellationToken);
        if (creatorId is null)
            return NotFound();
        if (userId == creatorId || member.Role == "owner")
            return Conflict(new { message = "The workspace creator/owner cannot be removed." });
        db.WorkspaceMembers.Remove(member);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPatch("{workspaceId:guid}/members/{userId:guid}/status")]
    public IActionResult UpdateMemberStatus(Guid workspaceId, Guid userId) =>
        StatusCode(StatusCodes.Status501NotImplemented, new
        {
            message = "Workspace member status requires a status column and migration; membership removal is available instead."
        });

    [HttpPost("{workspaceId:guid}/invitations")]
    public async Task<IActionResult> CreateInvitation(Guid workspaceId, CreateInvitationRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsWorkspaceAdmin(workspaceId, userId, cancellationToken))
            return NotFound();
        var email = request.Email.Trim().ToLowerInvariant();
        if (!email.Contains('@'))
            return BadRequest(new { message = "A valid email is required." });
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM workspaces WHERE id = {workspaceId} FOR UPDATE", cancellationToken);
        if (!await db.Workspaces.AnyAsync(x => x.Id == workspaceId && !x.IsArchived, cancellationToken))
            return NotFound();
        var policy = await billing.GetPolicyForWorkspaceAsync(workspaceId, cancellationToken);
        var now = DateTime.UtcNow;
        var reservedSeats = await db.WorkspaceMembers.CountAsync(x => x.WorkspaceId == workspaceId, cancellationToken)
            + await db.WorkspaceInvitations.CountAsync(
                x => x.WorkspaceId == workspaceId && x.Status == "pending" && x.ExpiresAt > now,
                cancellationToken);
        if (policy.MemberLimit is int memberLimit && reservedSeats >= memberLimit)
            return PaymentRequired($"Workspace đã đạt giới hạn {memberLimit} thành viên của gói {policy.PlanName}. Hãy nâng cấp gói.");

        var invitation = new WorkspaceInvitation
        {
            Id = Guid.NewGuid(), WorkspaceId = workspaceId, InvitedBy = userId,
            Email = email, Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant(),
            Status = "pending", ExpiresAt = now.AddDays(7), CreatedAt = now
        };
        db.WorkspaceInvitations.Add(invitation);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return CreatedAtAction(nameof(GetInvitations), new { workspaceId },
            new InvitationResponse(invitation.Id, invitation.WorkspaceId, invitation.Email,
                invitation.Status, invitation.ExpiresAt, invitation.CreatedAt, invitation.Token));
    }

    [HttpGet("{workspaceId:guid}/invitations")]
    public async Task<IActionResult> GetInvitations(Guid workspaceId, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        if (!await IsWorkspaceAdmin(workspaceId, userId, cancellationToken))
            return NotFound();
        var items = await db.WorkspaceInvitations.AsNoTracking().Where(x => x.WorkspaceId == workspaceId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new InvitationResponse(x.Id, x.WorkspaceId, x.Email, x.Status, x.ExpiresAt, x.CreatedAt, null))
            .ToListAsync(cancellationToken);
        return Ok(items);
    }

    [HttpGet("/api/invitations")]
    public async Task<IActionResult> GetIncomingInvitations(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out _))
            return Unauthorized();
        var email = User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email))
            return Forbid();
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var now = DateTime.UtcNow;
        var items = await db.WorkspaceInvitations.AsNoTracking()
            .Where(x => x.Email == normalizedEmail && x.Status == "pending" && x.ExpiresAt > now
                && !x.Workspace.IsArchived)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new IncomingInvitationResponse(x.Id, x.WorkspaceId, x.Workspace.Name,
                x.Email, x.InvitedByNavigation.FullName, x.ExpiresAt, x.CreatedAt))
            .ToListAsync(cancellationToken);
        return Ok(items);
    }

    [HttpPost("/api/invitations/{id:guid}/accept")]
    public Task<IActionResult> AcceptInvitationById(Guid id, CancellationToken cancellationToken) =>
        RespondInvitationById(id, "accepted", cancellationToken);

    [HttpPost("/api/invitations/{id:guid}/reject")]
    public Task<IActionResult> RejectInvitationById(Guid id, CancellationToken cancellationToken) =>
        RespondInvitationById(id, "rejected", cancellationToken);

    [HttpPost("/api/invitations/{token}/accept")]
    public Task<IActionResult> AcceptInvitation(string token, CancellationToken cancellationToken) =>
        RespondInvitation(token, "accepted", cancellationToken);

    [HttpPost("/api/invitations/{token}/reject")]
    public Task<IActionResult> RejectInvitation(string token, CancellationToken cancellationToken) =>
        RespondInvitation(token, "rejected", cancellationToken);

    [HttpDelete("/api/invitations/{id:guid}")]
    public async Task<IActionResult> DeleteInvitation(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var invitation = await db.WorkspaceInvitations.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (invitation is null || !await IsWorkspaceAdmin(invitation.WorkspaceId, userId, cancellationToken))
            return NotFound();
        db.WorkspaceInvitations.Remove(invitation);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<IActionResult> RespondInvitationById(Guid id, string status, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
            return Unauthorized();
        var email = User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email))
            return Forbid();

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM workspace_invitations WHERE id = {id} FOR UPDATE", cancellationToken);
        var invitation = await db.WorkspaceInvitations.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (invitation is null)
            return NotFound(new { message = "Không tìm thấy lời mời. Hãy kiểm tra liên kết hoặc liên hệ người mời." });
        if (!string.Equals(invitation.Email, email, StringComparison.OrdinalIgnoreCase))
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                message = "Tài khoản đang đăng nhập không khớp với email được mời. Vui lòng đăng nhập bằng tài khoản được mời."
            });
        if (invitation.Status != "pending")
            return NotFound(new { message = "Lời mời này đã được xử lý. Hãy liên hệ người mời nếu bạn cần lời mời mới." });
        if (invitation.ExpiresAt <= DateTime.UtcNow)
            return NotFound(new { message = "Lời mời đã hết hạn. Hãy liên hệ người mời để nhận lời mời mới." });
        if (status == "accepted")
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT id FROM workspaces WHERE id = {invitation.WorkspaceId} FOR UPDATE", cancellationToken);
            if (!await db.Workspaces.AnyAsync(
                    x => x.Id == invitation.WorkspaceId && !x.IsArchived, cancellationToken))
                return NotFound(new { message = "Workspace không còn khả dụng. Hãy liên hệ người mời." });
        }

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM users WHERE id = {userId} FOR UPDATE", cancellationToken);
        if (!await db.Users.AnyAsync(x => x.Id == userId, cancellationToken))
            return Unauthorized();

        var alreadyMember = await db.WorkspaceMembers.AnyAsync(
            x => x.WorkspaceId == invitation.WorkspaceId && x.UserId == userId, cancellationToken);
        if (status == "accepted" && !alreadyMember)
        {
            var policy = await billing.GetPolicyForWorkspaceAsync(invitation.WorkspaceId, cancellationToken);
            var memberCount = await db.WorkspaceMembers.CountAsync(
                x => x.WorkspaceId == invitation.WorkspaceId, cancellationToken);
            if (policy.MemberLimit is int memberLimit && memberCount >= memberLimit)
                return PaymentRequired($"Workspace đã đạt giới hạn {memberLimit} thành viên của gói {policy.PlanName}. Hãy đề nghị chủ workspace nâng cấp gói.");

            db.WorkspaceMembers.Add(new WorkspaceMember
            {
                Id = Guid.NewGuid(), WorkspaceId = invitation.WorkspaceId, UserId = userId,
                Role = "editor", JoinedAt = DateTime.UtcNow
            });
        }
        invitation.Status = status;

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Ok(new { invitationId = invitation.Id, status = invitation.Status });
    }

    private async Task<IActionResult> RespondInvitation(string token, string status, CancellationToken cancellationToken)
    {
        var invitationId = await db.WorkspaceInvitations.AsNoTracking()
            .Where(x => x.Token == token)
            .Select(x => (Guid?)x.Id)
            .SingleOrDefaultAsync(cancellationToken);
        return invitationId is null
            ? NotFound(new { message = "Không tìm thấy lời mời. Hãy kiểm tra liên kết hoặc liên hệ người mời." })
            : await RespondInvitationById(invitationId.Value, status, cancellationToken);
    }

    private bool TryGetCurrentUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private Task<bool> IsMember(Guid workspaceId, Guid userId, CancellationToken ct) =>
        WorkspaceAccess.IsMemberAsync(db, workspaceId, userId, ct);

    private Task<bool> IsWorkspaceAdmin(Guid workspaceId, Guid userId, CancellationToken ct) =>
        WorkspaceAccess.IsOwnerAsync(db, workspaceId, userId, cancellationToken: ct);

    private async System.Threading.Tasks.Task PermanentlyDeleteWorkspaceAsync(Guid workspaceId, CancellationToken cancellationToken)
    {
        await db.CalendarEventExternalAttendees
            .Where(x => x.Event.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.CalendarEventAttendees
            .Where(x => x.Event.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.TaskAssignees
            .Where(x => x.Task.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.OpportunityMembers
            .Where(x => x.Opportunity.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.CalendarEvents
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Tasks
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Opportunities
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Contacts
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Companies
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.PipelineStages
            .Where(x => x.Pipeline.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Pipelines
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.AuditLogs
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.WorkspaceInvitations
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.WorkspaceMembers
            .Where(x => x.WorkspaceId == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await db.Workspaces
            .Where(x => x.Id == workspaceId)
            .ExecuteDeleteAsync(cancellationToken);
    }

    private ObjectResult PaymentRequired(string message) =>
        StatusCode(StatusCodes.Status402PaymentRequired, new { message, billingUrl = "/billing" });

    private static string? NormalizeRole(string? role) => role?.Trim().ToLowerInvariant() switch
    {
        "editor" => "editor",
        "viewer" => "viewer",
        _ => null
    };

    private static WorkspaceResponse ToResponse(Workspace x, string role = "owner") =>
        new(x.Id, x.Name, x.Description, x.CreatedBy, x.CreatedAt, x.UpdatedAt, role, x.IsArchived);
}

public sealed record CreateWorkspaceRequest(string Name, string? Description);
public sealed record UpdateWorkspaceRequest(string Name, string? Description);
public sealed record WorkspaceResponse(Guid Id, string Name, string? Description, Guid CreatedBy,
    DateTime? CreatedAt, DateTime? UpdatedAt, string Role, bool IsArchived);
public sealed record WorkspaceMemberResponse(Guid UserId, string Email, string FullName,
    string? AvatarUrl, string Role, DateTime? JoinedAt, bool IsWorkspaceCreator);
public sealed record AddWorkspaceMemberRequest(Guid UserId, string Role);
public sealed record UpdateWorkspaceMemberRoleRequest(string Role);
public sealed record CreateInvitationRequest(string Email);
public sealed record InvitationResponse(Guid Id, Guid WorkspaceId, string Email, string Status, DateTime ExpiresAt, DateTime? CreatedAt, string? Token);
public sealed record IncomingInvitationResponse(Guid Id, Guid WorkspaceId, string WorkspaceName,
    string Email, string InvitedByName, DateTime ExpiresAt, DateTime? CreatedAt);
