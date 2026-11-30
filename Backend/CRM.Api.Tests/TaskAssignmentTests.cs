using System.Security.Claims;
using CRM.Api.Controllers;
using CRM.Api.Data;
using CRM.Api.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using AsyncTask = System.Threading.Tasks.Task;

namespace CRM.Api.Tests;

public sealed class TaskAssignmentTests
{
    [Fact]
    public async AsyncTask CreateAndEditMultipleAssigneesPreservesExistingAssignments()
    {
        await using var db = CreateDb();
        var (workspaceId, owner, member) = await SeedWorkspace(db);
        var controller = Controller(db, owner);
        var created = Assert.IsType<CreatedAtActionResult>(await controller.Create(
            new(workspaceId, null, "Task", null, "medium", null, null, [owner, member, owner]), CancellationToken.None));
        var task = Assert.IsType<TaskResponse>(created.Value);
        Assert.Equal(2, task.AssigneeUserIds.Count);
        var original = await db.TaskAssignees.SingleAsync(x => x.TaskId == task.Id && x.UserId == member);
        var originalId = original.Id;
        var originalAssignedAt = original.AssignedAt;

        var update = new UpdateTaskRequest(workspaceId, null, "Updated", null, "medium", null, null, [member]);
        Assert.IsType<OkObjectResult>(await controller.Update(task.Id, update, CancellationToken.None));
        var retained = Assert.Single(await db.TaskAssignees.Where(x => x.TaskId == task.Id).ToListAsync());
        Assert.Equal(originalId, retained.Id);
        Assert.Equal(originalAssignedAt, retained.AssignedAt);
        Assert.True(retained.IsPrimary);

        Assert.IsType<OkObjectResult>(await controller.Update(task.Id, update with { AssigneeUserIds = [member, owner] }, CancellationToken.None));
        Assert.Equal(originalId, (await db.TaskAssignees.SingleAsync(x => x.TaskId == task.Id && x.UserId == member)).Id);
        Assert.Equal(2, await db.TaskAssignees.CountAsync(x => x.TaskId == task.Id));

        Assert.IsType<OkObjectResult>(await controller.Update(task.Id, update with { AssigneeUserIds = [] }, CancellationToken.None));
        Assert.Empty(await db.TaskAssignees.Where(x => x.TaskId == task.Id).ToListAsync());
    }

    [Fact]
    public async AsyncTask RejectsOutsiderAndViewerCannotChangeAssignments()
    {
        await using var db = CreateDb();
        var (workspaceId, owner, member) = await SeedWorkspace(db);
        var controller = Controller(db, owner);
        var invalid = await controller.Create(
            new(workspaceId, null, "Task", null, "medium", null, null, [member, Guid.NewGuid()]), CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(invalid);
        Assert.Empty(await db.Tasks.ToListAsync());

        var created = Assert.IsType<CreatedAtActionResult>(await controller.Create(
            new(workspaceId, null, "Task", null, "medium", null, null, [owner]), CancellationToken.None));
        var task = Assert.IsType<TaskResponse>(created.Value);
        var viewer = Controller(db, member);
        Assert.IsType<NotFoundResult>(await viewer.Update(task.Id,
            new(workspaceId, null, "Changed", null, "medium", null, null, [member]), CancellationToken.None));
        Assert.Equal(owner, (await db.TaskAssignees.SingleAsync()).UserId);
    }

    private static CrmDbContext CreateDb() => new(new DbContextOptionsBuilder<CrmDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    private static async System.Threading.Tasks.Task<(Guid WorkspaceId, Guid Owner, Guid Member)> SeedWorkspace(CrmDbContext db)
    {
        var workspaceId = Guid.NewGuid();
        var owner = Guid.NewGuid();
        var member = Guid.NewGuid();
        db.Users.AddRange(
            new User { Id = owner, FullName = "Owner", Email = "owner@example.test", Password = "test" },
            new User { Id = member, FullName = "Member", Email = "member@example.test", Password = "test" });
        db.Workspaces.Add(new Workspace { Id = workspaceId, Name = "Sales", CreatedBy = owner });
        db.WorkspaceMembers.AddRange(
            new WorkspaceMember { Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = owner, Role = "owner" },
            new WorkspaceMember { Id = Guid.NewGuid(), WorkspaceId = workspaceId, UserId = member, Role = "viewer" });
        await db.SaveChangesAsync();
        return (workspaceId, owner, member);
    }

    private static TasksController Controller(CrmDbContext db, Guid userId) => new(db)
    {
        ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(
                    [new Claim(ClaimTypes.NameIdentifier, userId.ToString())], "test"))
            }
        }
    };
}
