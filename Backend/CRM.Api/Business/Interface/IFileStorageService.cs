namespace CRM.Api.Business.Interface;

public interface IFileStorageService
{
    Task<string> SaveAsync(Guid id, IFormFile file, CancellationToken cancellationToken);
    Task<Stream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken);
    Task DeleteAsync(string storageKey, CancellationToken cancellationToken);
}
