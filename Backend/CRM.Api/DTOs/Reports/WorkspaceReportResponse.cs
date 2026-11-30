namespace CRM.Api.DTOs.Reports;

/// <summary>Current opportunity and task statistics for a workspace.</summary>
public sealed record WorkspaceReportResponse(
    DateTimeOffset AsOf,
    OpportunityReportResponse Opportunities,
    TaskReportResponse Tasks,
    IReadOnlyList<MemberTaskReportResponse> Members);

/// <summary>Current opportunity counts and expected values, not actual revenue.</summary>
public sealed record OpportunityReportResponse(
    int Total, int Open, int Won, int Lost,
    decimal OpenExpectedValue, decimal WonExpectedValue, decimal? ConversionRate);

/// <summary>Current task counts; overdue tasks are open tasks past their due time.</summary>
public sealed record TaskReportResponse(int Total, int Completed, int Overdue, int Unassigned);

/// <summary>Task counts for a current workspace member.</summary>
public sealed record MemberTaskReportResponse(
    Guid UserId, string FullName, int Assigned, int Completed, int Overdue);
