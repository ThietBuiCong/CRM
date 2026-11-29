namespace CRM.Api.Models;

public partial class CalendarEventExternalAttendee
{
    public Guid Id { get; set; }

    public Guid EventId { get; set; }

    public string Email { get; set; } = null!;

    public DateTime InvitedAt { get; set; }

    public virtual CalendarEvent Event { get; set; } = null!;
}
