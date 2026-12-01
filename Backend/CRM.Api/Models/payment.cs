using System;
using System.Collections.Generic;

namespace CRM.Api.Models;

/// <summary>
/// saving the payment of user
/// </summary>
public partial class payment
{
    public Guid id { get; set; }

    public Guid? user_id { get; set; }

    public DateTime created_at { get; set; }

    public string? card_number { get; set; }

    public string? payment_method { get; set; }

    /// <summary>
    /// type of billing
    /// </summary>
    public long? type { get; set; }

    public DateTime? expired_at { get; set; }

    public bool? is_active { get; set; }

    public virtual type_of_billing? typeNavigation { get; set; }

    public virtual User? user { get; set; }
}
