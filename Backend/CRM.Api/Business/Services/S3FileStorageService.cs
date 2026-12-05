using CRM.Api.Business.Interface;
using System.Net;
using Amazon.S3;
using Amazon.S3.Model;

namespace CRM.Api.Business.Services;

public sealed class S3FileStorageService(IAmazonS3 s3, IConfiguration configuration) : IFileStorageService
{
    private readonly string _bucket = configuration["Storage:S3Bucket"]
        ?? throw new InvalidOperationException("Configure Storage:S3Bucket before using S3 storage.");

    public string Provider => "s3";

    public async Task<string> SaveAsync(Guid id, IFormFile file, CancellationToken cancellationToken)
    {
        var key = $"crm-uploads/{DateTime.UtcNow:yyyy/MM}/{id:N}";
        await using var input = file.OpenReadStream();
        await s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = _bucket,
            Key = key,
            InputStream = input,
            ContentType = string.IsNullOrWhiteSpace(file.ContentType)
                ? "application/octet-stream"
                : file.ContentType
        }, cancellationToken);
        return key;
    }

    public async Task<Stream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken)
    {
        try
        {
            var response = await s3.GetObjectAsync(new GetObjectRequest
            {
                BucketName = _bucket,
                Key = storageKey
            }, cancellationToken);
            return new S3ResponseStream(response);
        }
        catch (AmazonS3Exception exception) when (
            exception.StatusCode == HttpStatusCode.NotFound || exception.ErrorCode == "NoSuchKey")
        {
            return null;
        }
    }

    public async Task DeleteAsync(string storageKey, CancellationToken cancellationToken)
    {
        await s3.DeleteObjectAsync(new DeleteObjectRequest
        {
            BucketName = _bucket,
            Key = storageKey
        }, cancellationToken);
    }

    private sealed class S3ResponseStream(GetObjectResponse response) : Stream
    {
        private Stream Inner => response.ResponseStream;

        public override bool CanRead => Inner.CanRead;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position
        {
            get => throw new NotSupportedException();
            set => throw new NotSupportedException();
        }

        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count) => Inner.Read(buffer, offset, count);
        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default) =>
            Inner.ReadAsync(buffer, cancellationToken);
        public override Task<int> ReadAsync(
            byte[] buffer, int offset, int count, CancellationToken cancellationToken) =>
            Inner.ReadAsync(buffer, offset, count, cancellationToken);
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

        protected override void Dispose(bool disposing)
        {
            if (disposing)
                response.Dispose();
            base.Dispose(disposing);
        }

        public override ValueTask DisposeAsync()
        {
            response.Dispose();
            GC.SuppressFinalize(this);
            return ValueTask.CompletedTask;
        }
    }
}

