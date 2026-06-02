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
    public class AppointmentsController : ControllerBase
    {
        private readonly DataContext _context;

        public AppointmentsController(DataContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Appointment>>> GetAppointments()
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            
            var appointments = await _context.Appointments
                .Where(a => a.UserId == userId)
                .ToListAsync();
                
            return Ok(appointments);
        }

        [HttpPost]
        public async Task<ActionResult<Appointment>> AddAppointment(Appointment appointment)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                appointment.UserId = userId; 

                _context.Appointments.Add(appointment);
                await _context.SaveChangesAsync();

                return Ok(appointment);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy dodawaniu wizyty: {ex.Message}" });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateAppointment(string id, Appointment updatedAppointment)
        {
            try
            {
                var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                
                var appointment = await _context.Appointments.FirstOrDefaultAsync(a => a.Id == id && a.UserId == userId);

                if (appointment == null) return NotFound(new { message = "Nie znaleziono wizyty." });

                appointment.ClientId = updatedAppointment.ClientId;
                appointment.Date = updatedAppointment.Date;
                appointment.Time = updatedAppointment.Time;
                appointment.ServiceName = updatedAppointment.ServiceName;
                appointment.Price = updatedAppointment.Price;
                appointment.Notes = updatedAppointment.Notes;

                await _context.SaveChangesAsync();
                return Ok(appointment);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Błąd przy aktualizacji wizyty: {ex.Message}" });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteAppointment(string id)
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var appointment = await _context.Appointments.FirstOrDefaultAsync(a => a.Id == id && a.UserId == userId);

            if (appointment == null) return NotFound();

            _context.Appointments.Remove(appointment);
            await _context.SaveChangesAsync();

            return Ok();
        }
    }
}
