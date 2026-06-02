using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LashManagerApi.Data;
using LashManagerApi.Models;

namespace LashManagerApi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class InventoryController : ControllerBase
    {
        private readonly DataContext _context;

        public InventoryController(DataContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Inventory>>> GetInventory()
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            
            var inventories = await _context.Inventories
                .Where(i => i.UserId == userId)
                .ToListAsync();
                
            return Ok(inventories);
        }

        [HttpPost]
        public async Task<ActionResult<Inventory>> AddInventory(Inventory inventory)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                inventory.UserId = userId;

                _context.Inventories.Add(inventory);
                await _context.SaveChangesAsync();

                return Ok(inventory);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy dodawaniu produktu: {ex.Message}" });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateInventory(string id, Inventory updatedInventory)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                var inventory = await _context.Inventories.FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);

                if (inventory == null) return NotFound(new { message = "Nie znaleziono produktu." });
                
                inventory.Name = updatedInventory.Name;
                inventory.Quantity = updatedInventory.Quantity;
                inventory.Opened = updatedInventory.Opened;

                await _context.SaveChangesAsync();
                return Ok(inventory);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy aktualizacji produktu: {ex.Message}" });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteInventory(string id)
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var inventory = await _context.Inventories.FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);

            if (inventory == null) return NotFound();

            _context.Inventories.Remove(inventory);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Produkt pomyślnie usunięty." });
        }
    }
}
