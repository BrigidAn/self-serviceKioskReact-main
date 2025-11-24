namespace KioskAPI.Dtos
{
  using System.ComponentModel.DataAnnotations;

  public class TopUpDto
  {
    // Identity user ID
    [Required]
    public int Id { get; set; }

    [Required]
    [Range(1, double.MaxValue, ErrorMessage = "Amount must be greater than zero.")]
    public decimal Amount { get; set; }
  }

}