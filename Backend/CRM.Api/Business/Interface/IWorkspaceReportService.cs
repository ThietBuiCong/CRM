using CRM.Api.DTOs.Reports;

namespace CRM.Api.Business.Interface;

public interface IWorkspaceReportService
{
    Task<WorkspaceReportResponse> GetAsync(Guid workspaceId, CancellationToken cancellationToken);
}
