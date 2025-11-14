using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace KioskAPI.Dtos
{
    public class SupplierDto
    {
        public string Name { get; set; } = null!;
        public string? ContactInfo { get; set; }
    }
}