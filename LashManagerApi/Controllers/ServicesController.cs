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
    public class ServicesController : ControllerBase
    {
        private readonly DataContext _context;

        public ServicesController(DataContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Service>>> GetServices()
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            
            var services = await _context.Services
                .Where(s => s.UserId == userId)
                .ToListAsync();
                
            return Ok(services);
        }

        [HttpPost]
        public async Task<ActionResult<Service>> AddService(Service service)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                service.UserId = userId; 

                _context.Services.Add(service);
                await _context.SaveChangesAsync();

                return Ok(service);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy dodawaniu usługi: {ex.Message}" });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateService(string id, Service updatedService)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                var service = await _context.Services.FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);

                if (service == null) return NotFound(new { message = "Nie znaleziono usługi." });

                service.Name = updatedService.Name;
                service.Price = updatedService.Price;
                service.Duration = updatedService.Duration;
                service.Category = updatedService.Category;

                await _context.SaveChangesAsync();
                return Ok(service);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy aktualizacji usługi: {ex.Message}" });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteService(string id)
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var service = await _context.Services.FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);

            if (service == null) return NotFound();

            _context.Services.Remove(service);
            await _context.SaveChangesAsync();

            return Ok();
        }
    }
}
