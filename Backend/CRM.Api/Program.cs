using Microsoft.EntityFrameworkCore;
using CRM.Api.Data;
using CRM.Api.Business.Interface;
using CRM.Api.Business.Services;
using CRM.Api.Security;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using Amazon;
using Amazon.S3;

var builder = WebApplication.CreateBuilder(args);

var storageProvider = builder.Configuration["Storage:Provider"]?.Trim().ToLowerInvariant() ?? "local";
if (storageProvider is not ("local" or "s3"))
    throw new InvalidOperationException("Storage:Provider must be either 'local' or 's3'.");

builder.Services.AddScoped<ICompanyService, CompanyService>();
builder.Services.AddScoped<IWorkspaceReportService, WorkspaceReportService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddScoped<IFileStorageService, LocalFileStorageService>();
var awsRegion = builder.Configuration["AWS:Region"];
var s3Bucket = builder.Configuration["Storage:S3Bucket"];
if (storageProvider == "s3" || (!string.IsNullOrWhiteSpace(awsRegion) && !string.IsNullOrWhiteSpace(s3Bucket)))
{
    if (string.IsNullOrWhiteSpace(awsRegion) || string.IsNullOrWhiteSpace(s3Bucket))
        throw new InvalidOperationException("Configure AWS:Region and Storage:S3Bucket to use S3 storage.");

    builder.Services.AddSingleton<IAmazonS3>(_ =>
        new AmazonS3Client(RegionEndpoint.GetBySystemName(awsRegion)));
    builder.Services.AddScoped<IFileStorageService, S3FileStorageService>();
}
builder.Services.AddSingleton<CrmTokenService>();
var dataProtection = builder.Services.AddDataProtection().SetApplicationName("CRM.Api");
var dataProtectionKeysPath = builder.Configuration["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(dataProtectionKeysPath))
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeysPath));
else if (!builder.Environment.IsDevelopment())
    throw new InvalidOperationException(
        "Configure DataProtection:KeysPath (or DataProtection__KeysPath) to a shared persistent volume.");
var signingKey = builder.Configuration["Authentication:SigningKey"];
if (!builder.Environment.IsDevelopment()
    && (string.IsNullOrWhiteSpace(signingKey)
        || System.Text.Encoding.UTF8.GetByteCount(signingKey) < 32))
    throw new InvalidOperationException(
        "Configure Authentication:SigningKey (or Authentication__SigningKey) to at least 32 characters.");
builder.Services.AddAuthentication("Bearer")
    .AddScheme<AuthenticationSchemeOptions, CrmBearerHandler>("Bearer", _ => { });
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.Headers.RetryAfter = "900";
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Bạn đã gửi quá nhiều yêu cầu OTP. Vui lòng chờ tối đa 15 phút rồi thử lại." },
            cancellationToken);
    };
    options.AddPolicy("otp", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                ?? context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0,
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst
            }));
});
builder.Services.AddControllers();

//Kết nối tới DB

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException("Configure ConnectionStrings:DefaultConnection with the Supabase PostgreSQL connection string.");

builder.Services.AddDbContext<CrmDbContext>(options =>
    options.UseNpgsql(connectionString));

// Đăng ký dịch vụ Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();
app.Use(async (context, next) =>
{
    var method = context.Request.Method;
    var unsafeMethod = !HttpMethods.IsGet(method) && !HttpMethods.IsHead(method)
        && !HttpMethods.IsOptions(method);
    if (unsafeMethod
        && (context.Request.Cookies.ContainsKey(CrmSessionCookies.AccessName)
            || context.Request.Path.StartsWithSegments("/api/auth/session"))
        && context.Request.Headers[CrmSessionCookies.RequestHeader] != "1")
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new { message = "Missing session request header." });
        return;
    }
    await next();
});
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
// Cấu hình Swagger UI
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.MapControllers();
app.MapGet("/api/health", () => Results.Ok(new { status = "Healthy" }))
    .WithName("HealthCheck");
app.MapGet("/api/health/live", () => Results.Ok(new { status = "Live" }))
    .WithName("LivenessCheck");
app.MapGet("/api/health/ready", async (CrmDbContext db) =>
{
    var isConnected = await db.Database.CanConnectAsync();
    return isConnected
        ? Results.Ok(new { status = "Ready" })
        : Results.Problem(
            title: "Cơ sở dữ liệu chưa sẵn sàng",
            detail: "Backend không kết nối được PostgreSQL. Kiểm tra ConnectionStrings__DefaultConnection trong .env, thông tin đăng nhập và kết nối mạng tới database.",
            statusCode: StatusCodes.Status503ServiceUnavailable);
}).WithName("ReadinessCheck");
app.MapGet("/api/health/database", async (CrmDbContext db) =>
{
    bool isConnected = await db.Database.CanConnectAsync();

    if (isConnected)
    {
        return Results.Ok(new
        {
            status = "Connected",
            message = "Success"
        });
    }

    return Results.Problem(
        title: "Error",
        detail: "Khong the ket noi toi DB!"
    );
}).WithName("CheckDatabaseConnection");


app.Run();