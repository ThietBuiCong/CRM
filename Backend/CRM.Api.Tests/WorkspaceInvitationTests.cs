using System.Text.Json;
using CRM.Api.Controllers;
using CRM.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CRM.Api.Tests;

public sealed class WorkspaceInvitationTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task UnknownInvitationTokenReturnsHelpfulMessage(bool accept)
    {
        await using var db = new CrmDbContext(new DbContextOptionsBuilder<CrmDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var controller = new WorkspacesController(db, null!);

        var result = accept
            ? await controller.AcceptInvitation("unknown-token", CancellationToken.None)
            : await controller.RejectInvitation("unknown-token", CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(result);
        var body = JsonSerializer.SerializeToElement(notFound.Value);
        Assert.Contains("Không tìm thấy lời mời", body.GetProperty("message").GetString());
    }
}
