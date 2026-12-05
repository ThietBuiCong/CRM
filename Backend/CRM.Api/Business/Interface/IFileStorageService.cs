namespace CRM.Api.Business.Interface;

public interface IFileStorageService
{
    string Provider { get; }
    Task<string> SaveAsync(Guid id, IFormFile file, CancellationToken cancellationToken);
    Task<Stream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken);
    Task DeleteAsync(string storageKey, CancellationToken cancellationToken);
}
