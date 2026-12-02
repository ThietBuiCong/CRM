using CRM.Api.Security;

namespace CRM.Api.Tests;

public class TotpServiceTests
{
    [Fact]
    public void ProvisioningUri_UsesCloudCrmForLabelAndIssuer()
    {
        var uri = TotpService.CreateProvisioningUri("user@example.com", "TESTSECRET");

        Assert.Equal("otpauth://totp/CloudCRM%3Auser%40example.com?secret=TESTSECRET&issuer=CloudCRM&algorithm=SHA1&digits=6&period=30", uri);
    }

    [Fact]
    public void Verification_StillAcceptsExistingAuthenticatorCodes()
    {
        var valid = TotpService.TryVerify(
            "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082", DateTimeOffset.FromUnixTimeSeconds(59), out var step);

        Assert.True(valid);
        Assert.Equal(1, step);
    }
}
