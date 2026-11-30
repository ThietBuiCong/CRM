using System.Data;
using System.Data.Common;
using System.Security.Claims;
using CRM.Api.Business.Services;
using CRM.Api.Controllers;
using CRM.Api.Data;
using CRM.Api.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using AsyncTask = System.Threading.Tasks.Task;
using CrmTask = CRM.Api.Models.Task;

namespace CRM.Api.Tests;

public sealed class WorkspaceReportTests
{
    private static CrmDbContext CreateDb() => new(new DbContextOptionsBuilder<CrmDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Fact]
    public async AsyncTask EmptyWorkspaceHasNoConversionRate()
    {
        await using var db = CreateDb();
        var report = await new WorkspaceReportService(db).GetAsync(Guid.NewGuid(), CancellationToken.None);

        Assert.Equal(0, report.Opportunities.Total);
        Assert.Null(report.Opportunities.ConversionRate);
        Assert.Equal(0, report.Tasks.Overdue);
        Assert.Empty(report.Members);
    }

    [Fact]
    public async AsyncTask ReportScopesCountsAndHandlesOverdueAndSharedAssignments()
    {
        await using var db = CreateDb();
        var workspaceId = Guid.NewGuid();
        var otherWorkspaceId = Guid.NewGuid();
        var alice = new User { Id = Guid.NewGuid(), FullName = "Alice", Email = "alice@example.test", Password = "test" };
        var bob = new User { Id = Guid.NewGuid(), FullName = "Bob", Email = "bob@example.test", Password = "test" };
        db.Users.AddRange(alice, bob);
        db.Workspaces.Add(new Workspace { Id = workspaceId, Name = "Sales", CreatedBy = alice.Id });
        db.WorkspaceMembers.AddRange(
            new WorkspaceMember { Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = alice.Id, Role = "owner" },
            new WorkspaceMember { Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = bob.Id, Role = "viewer" });
        db.Opportunities.AddRange(
            Opportunity(workspaceId, "won", 100), Opportunity(workspaceId, "won", 200),
            Opportunity(workspaceId, "lost", 300), Opportunity(workspaceId, "open", 400),
            Opportunity(otherWorkspaceId, "won", 9999));
        var overdue = Task(workspaceId, "todo", DateTime.UtcNow.AddDays(-1));
        var done = Task(workspaceId, "done", DateTime.UtcNow.AddDays(-1));
        var completed = Task(workspaceId, "completed", DateTime.UtcNow.AddDays(-1));
        var cancelled = Task(workspaceId, "cancelled", DateTime.UtcNow.AddDays(-1));
        var future = Task(workspaceId, "in_progress", DateTime.UtcNow.AddDays(1));
        var undated = Task(workspaceId, "todo", null);
        var otherTask = Task(otherWorkspaceId, "todo", DateTime.UtcNow.AddDays(-1));
        db.Tasks.AddRange(overdue, done, completed, cancelled, future, undated, otherTask);
        db.TaskAssignees.AddRange(
            Assignment(overdue.Id, alice.Id), Assignment(overdue.Id, bob.Id),
            Assignment(done.Id, alice.Id), Assignment(completed.Id, bob.Id),
            Assignment(future.Id, bob.Id), Assignment(otherTask.Id, alice.Id));
        await db.SaveChangesAsync();

        var report = await new WorkspaceReportService(db).GetAsync(workspaceId, CancellationToken.None);

        Assert.Equal(4, report.Opportunities.Total);
        Assert.Equal(2, report.Opportunities.Won);
        Assert.Equal(1, report.Opportunities.Lost);
        Assert.Equal(200m / 3m, report.Opportunities.ConversionRate);
        Assert.Equal(300m, report.Opportunities.WonExpectedValue);
        Assert.Equal(400m, report.Opportunities.OpenExpectedValue);
        Assert.Equal(new(6, 2, 1, 2), report.Tasks);
        Assert.Collection(report.Members,
            member => { Assert.Equal("Alice", member.FullName); Assert.Equal(2, member.Assigned); Assert.Equal(1, member.Completed); Assert.Equal(1, member.Overdue); },
            member => { Assert.Equal("Bob", member.FullName); Assert.Equal(3, member.Assigned); Assert.Equal(1, member.Completed); Assert.Equal(1, member.Overdue); });
    }

    [Fact]
    public async AsyncTask ReportRejectsNonMembersAndArchivedWorkspaces()
    {
        await using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var workspaceId = Guid.NewGuid();
        var workspace = new Workspace { Id = workspaceId, Name = "Sales", CreatedBy = memberId };
        db.Workspaces.Add(workspace);
        db.WorkspaceMembers.Add(new WorkspaceMember { Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = memberId, Role = "viewer" });
        await db.SaveChangesAsync();
        var controller = new WorkspacesController(db) { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() } };
        var service = new WorkspaceReportService(db);

        controller.HttpContext.User = UserWithId(Guid.NewGuid());
        Assert.IsType<NotFoundResult>(await controller.Report(workspaceId, service, CancellationToken.None));
        controller.HttpContext.User = UserWithId(memberId);
        Assert.IsType<OkObjectResult>(await controller.Report(workspaceId, service, CancellationToken.None));
        workspace.IsArchived = true;
        await db.SaveChangesAsync();
        Assert.IsType<NotFoundResult>(await controller.Report(workspaceId, service, CancellationToken.None));
    }

    [Fact]
    public async AsyncTask ReportQueriesTranslateForPostgresWithoutConnecting()
    {
        var interceptor = new EmptyPostgresReader();
        await using var db = new CrmDbContext(new DbContextOptionsBuilder<CrmDbContext>()
            .UseNpgsql("Host=127.0.0.1;Database=isolated_test;Username=test;Password=test")
            .AddInterceptors(interceptor)
            .Options);

        await new WorkspaceReportService(db).GetAsync(Guid.NewGuid(), CancellationToken.None);

        Assert.Equal(3, interceptor.Commands.Count);
        Assert.All(interceptor.Commands, command => Assert.Contains("SELECT", command));
    }

    private sealed class EmptyPostgresReader : DbConnectionInterceptor, IDbCommandInterceptor
    {
        public List<string> Commands { get; } = [];

        public override ValueTask<InterceptionResult> ConnectionOpeningAsync(
            DbConnection connection, ConnectionEventData eventData, InterceptionResult result,
            CancellationToken cancellationToken = default) =>
            ValueTask.FromResult(InterceptionResult.Suppress());

        public ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            Commands.Add(command.CommandText);
            return ValueTask.FromResult(InterceptionResult<DbDataReader>.SuppressWithResult(new DataTable().CreateDataReader()));
        }
    }

    private static ClaimsPrincipal UserWithId(Guid id) =>
        new(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, id.ToString())], "test"));

    private static Opportunity Opportunity(Guid workspaceId, string status, decimal value) =>
        new() { Id = Guid.NewGuid(), WorkspaceId = workspaceId, Status = status, Title = "Deal", ExpectedValue = value };

    private static CrmTask Task(Guid workspaceId, string status, DateTime? due) =>
        new() { Id = Guid.NewGuid(), WorkspaceId = workspaceId, Status = status, Title = "Task", Priority = "medium", DueDate = due };

    private static TaskAssignee Assignment(Guid taskId, Guid userId) =>
        new() { Id = Guid.NewGuid(), TaskId = taskId, UserId = userId };
}
