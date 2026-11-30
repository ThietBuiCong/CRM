using CRM.Api.Business.Interface;
using CRM.Api.Data;
using CRM.Api.DTOs.Reports;
using Microsoft.EntityFrameworkCore;

namespace CRM.Api.Business.Services;

public sealed class WorkspaceReportService(CrmDbContext db) : IWorkspaceReportService
{
    public async Task<WorkspaceReportResponse> GetAsync(Guid workspaceId, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var opportunityGroups = await db.Opportunities.AsNoTracking()
            .Where(item => item.WorkspaceId == workspaceId)
            .GroupBy(item => item.Status)
            .Select(group => new { Status = group.Key, Count = group.Count(), Value = group.Sum(item => item.ExpectedValue) })
            .ToListAsync(cancellationToken);
        var open = opportunityGroups.SingleOrDefault(group => group.Status == "open");
        var won = opportunityGroups.SingleOrDefault(group => group.Status == "won");
        var lost = opportunityGroups.SingleOrDefault(group => group.Status == "lost");
        var wonCount = won?.Count ?? 0;
        var lostCount = lost?.Count ?? 0;
        decimal? conversionRate = wonCount + lostCount == 0 ? null : 100m * wonCount / (wonCount + lostCount);
        var opportunities = new OpportunityReportResponse(
            opportunityGroups.Sum(group => group.Count), open?.Count ?? 0, wonCount, lostCount,
            open?.Value ?? 0m, won?.Value ?? 0m, conversionRate);

        var taskGroups = await db.Tasks.AsNoTracking()
            .Where(item => item.WorkspaceId == workspaceId)
            .GroupBy(_ => 1)
            .Select(group => new
            {
                Total = group.Count(),
                Completed = group.Count(item => item.Status == "completed" || item.Status == "done"),
                Overdue = group.Count(item => (item.Status == "todo" || item.Status == "in_progress") && item.DueDate < now),
                Unassigned = group.Count(item => !item.TaskAssignees.Any())
            })
            .SingleOrDefaultAsync(cancellationToken);
        var tasks = new TaskReportResponse(taskGroups?.Total ?? 0, taskGroups?.Completed ?? 0,
            taskGroups?.Overdue ?? 0, taskGroups?.Unassigned ?? 0);

        var members = await db.WorkspaceMembers.AsNoTracking()
            .Where(member => member.WorkspaceId == workspaceId)
            .OrderBy(member => member.User.FullName).ThenBy(member => member.UserId)
            .Select(member => new MemberTaskReportResponse(
                member.UserId, member.User.FullName,
                member.User.TaskAssignees.Count(assignment => assignment.Task.WorkspaceId == workspaceId),
                member.User.TaskAssignees.Count(assignment => assignment.Task.WorkspaceId == workspaceId
                    && (assignment.Task.Status == "completed" || assignment.Task.Status == "done")),
                member.User.TaskAssignees.Count(assignment => assignment.Task.WorkspaceId == workspaceId
                    && (assignment.Task.Status == "todo" || assignment.Task.Status == "in_progress")
                    && assignment.Task.DueDate < now)))
            .ToListAsync(cancellationToken);

        return new WorkspaceReportResponse(new DateTimeOffset(now), opportunities, tasks, members);
    }
}
