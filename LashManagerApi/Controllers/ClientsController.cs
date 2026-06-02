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
    public class ClientsController : ControllerBase
    {
        private readonly DataContext _context;

        public ClientsController(DataContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Client>>> GetClients()
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            
            var clients = await _context.Clients
                .Where(c => c.UserId == userId)
                .ToListAsync();
                
            return Ok(clients);
        }

        [HttpPost]
        public async Task<ActionResult<Client>> AddClient(Client client)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                client.UserId = userId;

                _context.Clients.Add(client);
                await _context.SaveChangesAsync();

                return Ok(client);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy dodawaniu klientki: {ex.Message}" });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateClient(string id, Client updatedClient)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                var client = await _context.Clients.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);

                if (client == null) return NotFound(new { message = "Nie znaleziono klientki." });
                client.Name = updatedClient.Name;
                client.Surname = updatedClient.Surname;
                client.Ig = updatedClient.Ig;
                client.IsModel = updatedClient.IsModel;
                client.HasSurvey = updatedClient.HasSurvey;
                client.Notes = updatedClient.Notes;
                client.Archived = updatedClient.Archived;

                await _context.SaveChangesAsync();
                return Ok(client);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy aktualizacji klientki: {ex.Message}" });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteClient(string id)
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var client = await _context.Clients.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);

            if (client == null) return NotFound();

            client.Archived = true; 
            await _context.SaveChangesAsync();

            return Ok(new { message = "Klientka pomyślnie zarchiwizowana." });
        }
    }
}
