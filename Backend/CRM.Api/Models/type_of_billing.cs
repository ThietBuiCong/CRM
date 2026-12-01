using System;
using System.Collections.Generic;

namespace CRM.Api.Models;

public partial class type_of_billing
{
    public long id { get; set; }

    public string? name { get; set; }

    public decimal? price { get; set; }

    public virtual ICollection<payment> payments { get; set; } = new List<payment>();
}
