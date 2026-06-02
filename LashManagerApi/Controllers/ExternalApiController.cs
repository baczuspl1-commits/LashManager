using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text.Json;

namespace LashManagerApi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ExternalApiController : ControllerBase
    {
        private readonly HttpClient _httpClient;

        public ExternalApiController()
        {
            _httpClient = new HttpClient();
        }

        [HttpGet("weather")]
        public async Task<IActionResult> GetWeather()
        {
            try
            {
                var response = await _httpClient.GetStringAsync("https://api.open-meteo.com/v1/forecast?latitude=52.2298&longitude=21.0118&current=temperature_2m,relative_humidity_2m");
                var weatherData = JsonSerializer.Deserialize<JsonElement>(response);
                
                var current = weatherData.GetProperty("current");
                var temp = current.GetProperty("temperature_2m").GetDouble();
                var humidity = current.GetProperty("relative_humidity_2m").GetDouble();

                return Ok(new 
                { 
                    temperature = temp, 
                    humidity = humidity, 
                    message = $"Temperatura: {temp}°C, Wilgotność: {humidity}%" 
                });
            }
            catch
            {
                return BadRequest(new { message = "Błąd pobierania pogody." });
            }
        }

        [HttpGet("currency")]
        public async Task<IActionResult> GetCurrencyRates()
        {
            try
            {
                var eurResponse = await _httpClient.GetStringAsync("http://api.nbp.pl/api/exchangerates/rates/a/eur/?format=json");
                var eurData = JsonSerializer.Deserialize<JsonElement>(eurResponse);
                var eurRate = eurData.GetProperty("rates")[0].GetProperty("mid").GetDouble();

                var usdResponse = await _httpClient.GetStringAsync("http://api.nbp.pl/api/exchangerates/rates/a/usd/?format=json");
                var usdData = JsonSerializer.Deserialize<JsonElement>(usdResponse);
                var usdRate = usdData.GetProperty("rates")[0].GetProperty("mid").GetDouble();

                return Ok(new 
                { 
                    eur = eurRate, 
                    usd = usdRate 
                });
            }
            catch
            {
                return BadRequest(new { message = "Błąd pobierania kursów walut z NBP." });
            }
        }
    }
}
