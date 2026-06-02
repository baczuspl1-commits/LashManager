namespace LashManagerApi.Models
{
    public class Inventory
    {
        public string Id { get; set; } = Guid.NewGuid().ToString();
        public int UserId { get; set; }
        public User? User { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public bool Opened { get; set; }
    }
}
