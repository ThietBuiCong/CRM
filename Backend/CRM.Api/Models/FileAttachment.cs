namespace CRM.Api.Models;

public sealed class FileAttachment
{
    public Guid Id { get; set; }
    public Guid? WorkspaceId { get; set; }
    public Guid UploadedBy { get; set; }
    public string EntityType { get; set; } = null!;
    public Guid EntityId { get; set; }
    public string FileName { get; set; } = null!;
    public string ContentType { get; set; } = null!;
    public long Size { get; set; }
    public string StorageProvider { get; set; } = null!;
    public string StorageKey { get; set; } = null!;
    public string StorageUrl { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
}
