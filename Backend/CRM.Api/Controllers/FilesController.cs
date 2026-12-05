using System.Security.Claims;
using CRM.Api.Business.Interface;
using CRM.Api.Data;
using CRM.Api.Models;
using CRM.Api.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CRM.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/files")]
public sealed class FilesController(
    CrmDbContext db,
    IEnumerable<IFileStorageService> storageServices,
    IConfiguration configuration) : ControllerBase
{
    private const long MaxFileSize = 20 * 1024 * 1024;
    private const long MaxAvatarSize = 5 * 1024 * 1024;
    private readonly Dictionary<string, IFileStorageService> _storageByProvider =
        storageServices.ToDictionary(x => x.Provider, StringComparer.OrdinalIgnoreCase);
    private readonly string _uploadProvider =
        configuration["Storage:Provider"]?.Trim().ToLowerInvariant() ?? "local";

    [HttpGet("{entityType}/{entityId:guid}")]
    public async Task<IActionResult> List(string entityType, Guid entityId, CancellationToken cancellationToken)
    {
        if (!TryUserId(out var userId))
            return Unauthorized();
        if (entityType == "avatar")
        {
            if (entityId != userId)
                return Forbid();
        }
        else
        {
            var workspaceId = await GetWorkspaceId(entityType, entityId, cancellationToken);
            if (!workspaceId.HasValue || !await WorkspaceAccess.IsMemberAsync(db, workspaceId.Value, userId, cancellationToken))
                return NotFound();
        }

        var files = await db.FileAttachments.AsNoTracking()
            .Where(x => x.EntityType == entityType && x.EntityId == entityId)
            .OrderBy(x => x.CreatedAt)
            .Select(x => new FileAttachmentResponse(
                x.Id, x.FileName, x.ContentType, x.Size, x.StorageUrl, x.CreatedAt))
            .ToListAsync(cancellationToken);
        return Ok(files);
    }

    [HttpPost("{entityType}/{entityId:guid}")]
    [RequestSizeLimit(MaxFileSize)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxFileSize)]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> Upload(
        string entityType, Guid entityId, IFormFile? file, CancellationToken cancellationToken)
    {
        if (!TryUserId(out var userId))
            return Unauthorized();
        if (!IsAttachmentType(entityType) || file is null || file.Length == 0 || file.Length > MaxFileSize
            || string.IsNullOrWhiteSpace(Path.GetFileName(file.FileName))
            || Path.GetFileName(file.FileName).Length > 255 || file.ContentType.Length > 255)
            return BadRequest(new { message = "Chỉ hỗ trợ tệp công việc, cơ hội hoặc lịch hẹn tối đa 20 MB." });
        var workspaceId = await GetWorkspaceId(entityType, entityId, cancellationToken);
        if (!workspaceId.HasValue || !await WorkspaceAccess.CanEditAsync(db, workspaceId.Value, userId, cancellationToken))
            return NotFound();
        var attachment = await StoreFile(entityType, entityId, workspaceId, userId, file, cancellationToken);
        return Created(attachment.StorageUrl, ToResponse(attachment));
    }

    [HttpPost("avatar")]
    [RequestSizeLimit(MaxAvatarSize)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxAvatarSize)]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadAvatar(IFormFile? file, CancellationToken cancellationToken)
    {
        if (!TryUserId(out var userId))
            return Unauthorized();
        if (file is null || file.Length == 0 || file.Length > MaxAvatarSize || !IsImage(file)
            || Path.GetFileName(file.FileName).Length > 255)
            return BadRequest(new { message = "Ảnh đại diện phải là PNG, JPEG, GIF hoặc WebP và tối đa 5 MB." });
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
            return Unauthorized();
        var attachment = await StoreFile("avatar", userId, null, userId, file, cancellationToken);
        user.AvatarUrl = attachment.StorageUrl;
        user.UpdateAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(attachment));
    }

    [HttpGet("{id:guid}/content")]
    public async Task<IActionResult> Download(Guid id, CancellationToken cancellationToken)
    {
        if (!TryUserId(out var userId))
            return Unauthorized();
        var attachment = await db.FileAttachments.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (attachment is null)
            return NotFound();
        if (attachment.EntityType == "avatar")
        {
            if (!await db.Users.AnyAsync(
                    x => x.Id == attachment.EntityId && x.AvatarUrl == attachment.StorageUrl, cancellationToken))
                return NotFound();
        }
        else
        {
            var workspaceId = await GetWorkspaceId(attachment.EntityType, attachment.EntityId, cancellationToken);
            if (!attachment.WorkspaceId.HasValue || workspaceId != attachment.WorkspaceId
                || !await WorkspaceAccess.IsMemberAsync(db, attachment.WorkspaceId.Value, userId, cancellationToken))
                return NotFound();
        }

        var stream = await GetStorage(attachment.StorageProvider)
            .OpenReadAsync(attachment.StorageKey, cancellationToken);
        if (stream is null)
            return NotFound();
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers.CacheControl = "private, no-store";
        if (attachment.EntityType == "avatar")
        {
            Response.Headers["Content-Disposition"] = $"inline; filename*=UTF-8''{Uri.EscapeDataString(attachment.FileName)}";
            return File(stream, attachment.ContentType);
        }
        return File(stream, attachment.ContentType, attachment.FileName);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!TryUserId(out var userId))
            return Unauthorized();
        var attachment = await db.FileAttachments.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (attachment is null)
            return NotFound();
        if (attachment.EntityType == "avatar")
        {
            if (attachment.EntityId != userId)
                return NotFound();
        }
        else if (!attachment.WorkspaceId.HasValue
            || !await WorkspaceAccess.CanEditAsync(db, attachment.WorkspaceId.Value, userId, cancellationToken))
        {
            return NotFound();
        }

        db.FileAttachments.Remove(attachment);
        await db.SaveChangesAsync(cancellationToken);
        await GetStorage(attachment.StorageProvider).DeleteAsync(attachment.StorageKey, cancellationToken);
        if (attachment.EntityType == "avatar")
        {
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
            if (user?.AvatarUrl == attachment.StorageUrl)
            {
                user.AvatarUrl = null;
                await db.SaveChangesAsync(cancellationToken);
            }
        }
        return NoContent();
    }

    private async Task<FileAttachment> StoreFile(
        string entityType, Guid entityId, Guid? workspaceId, Guid userId,
        IFormFile file, CancellationToken cancellationToken)
    {
        var id = Guid.NewGuid();
        var storage = GetStorage(_uploadProvider);
        var storageKey = await storage.SaveAsync(id, file, cancellationToken);
        var attachment = new FileAttachment
        {
            Id = id,
            WorkspaceId = workspaceId,
            UploadedBy = userId,
            EntityType = entityType,
            EntityId = entityId,
            FileName = Path.GetFileName(file.FileName),
            ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
            Size = file.Length,
            StorageProvider = storage.Provider,
            StorageKey = storageKey,
            StorageUrl = $"/api/files/{id:D}/content",
            CreatedAt = DateTime.UtcNow
        };
        db.FileAttachments.Add(attachment);
        await db.SaveChangesAsync(cancellationToken);
        return attachment;
    }

    private IFileStorageService GetStorage(string provider) =>
        _storageByProvider.TryGetValue(provider, out var storage)
            ? storage
            : throw new InvalidOperationException($"Storage provider '{provider}' is not configured.");

    private async Task<Guid?> GetWorkspaceId(string entityType, Guid entityId, CancellationToken cancellationToken) =>
        entityType switch
        {
            "task" => await db.Tasks.Where(x => x.Id == entityId).Select(x => (Guid?)x.WorkspaceId).SingleOrDefaultAsync(cancellationToken),
            "opportunity" => await db.Opportunities.Where(x => x.Id == entityId).Select(x => (Guid?)x.WorkspaceId).SingleOrDefaultAsync(cancellationToken),
            "calendar_event" => await db.CalendarEvents.Where(x => x.Id == entityId).Select(x => (Guid?)x.WorkspaceId).SingleOrDefaultAsync(cancellationToken),
            _ => null
        };

    private bool TryUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private static bool IsAttachmentType(string entityType) =>
        entityType is "task" or "opportunity" or "calendar_event";

    private static bool IsImage(IFormFile file)
    {
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var contentType = file.ContentType.ToLowerInvariant();
        return (extension, contentType) is
            (".png", "image/png") or
            (".jpg", "image/jpeg") or
            (".jpeg", "image/jpeg") or
            (".gif", "image/gif") or
            (".webp", "image/webp");
    }

    private static FileAttachmentResponse ToResponse(FileAttachment file) =>
        new(file.Id, file.FileName, file.ContentType, file.Size, file.StorageUrl, file.CreatedAt);
}

/// <summary>Metadata for a file stored for a CRM record.</summary>
public sealed record FileAttachmentResponse(
    Guid Id, string FileName, string ContentType, long Size, string Url, DateTime CreatedAt);
