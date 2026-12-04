using System.Globalization;

namespace LimpiezaUrbana.API.Services;

public sealed class BrandingConfig
{
    public string InstitutionTitle { get; }
    public string DepartmentSubtitle { get; }
    public byte[] ColorPrimario { get; }
    public byte[] ColorPrimarioOscuro { get; }
    public byte[] ColorPrimarioSuave { get; }
    public byte[] ColorSecundario { get; }
    public byte[] ColorSecundarioSuave { get; }
    public byte[] ColorAcentoTercero { get; }
    public byte[] ColorAcentoCuarto { get; }
    public byte[] ColorGrisSuave { get; }
    public byte[] ColorBorde { get; }
    public byte[] ColorTextoOscuro { get; }
    public byte[] ColorBlanco { get; } = [0xFF, 0xFF, 0xFF];
    public TimeZoneInfo TimeZone { get; }

    public BrandingConfig(IConfiguration configuration)
    {
        var section = configuration.GetSection("Branding");

        InstitutionTitle = section["InstitutionTitle"]?.Trim()
            ?? "LIMPIEZA URBANA — GOBIERNO MUNICIPAL";
        DepartmentSubtitle = section["DepartmentSubtitle"]?.Trim()
            ?? "Dirección de Limpieza de Calles y Descacharrización";

        ColorPrimario = ParseHexRgb(section["PrimaryHex"], [0x72, 0x1B, 0x3A]);
        ColorPrimarioOscuro = ParseHexRgb(section["PrimaryDarkHex"], [0x3D, 0x0C, 0x1E]);
        ColorPrimarioSuave = ParseHexRgb(section["PrimarySoftHex"], [0xF9, 0xEC, 0xF1]);
        ColorSecundario = ParseHexRgb(section["SecondaryHex"], [0xC8, 0x9E, 0x4F]);
        ColorSecundarioSuave = ParseHexRgb(section["SecondarySoftHex"], [0xFA, 0xF3, 0xE4]);
        ColorAcentoTercero = ParseHexRgb(section["AccentThirdHex"], [0x2F, 0x6F, 0x7E]);
        ColorAcentoCuarto = ParseHexRgb(section["AccentFourthHex"], [0x5C, 0x4B, 0x7D]);
        ColorGrisSuave = ParseHexRgb(section["NeutralSoftHex"], [0xF4, 0xF5, 0xF7]);
        ColorBorde = ParseHexRgb(section["BorderHex"], [0xD5, 0xD7, 0xDD]);
        ColorTextoOscuro = ParseHexRgb(section["TextDarkHex"], [0x23, 0x24, 0x28]);

        TimeZone = ResolverZonaHoraria(section["TimeZoneId"]);
    }

    public DateTime AhoraLocal() => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZone);

    public static byte[] ParseHexRgb(string? hex, byte[] fallback)
    {
        if (string.IsNullOrWhiteSpace(hex))
            return fallback;

        var clean = hex.Trim().TrimStart('#');
        if (clean.Length != 6)
            return fallback;

        if (byte.TryParse(clean[..2], NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var r) &&
            byte.TryParse(clean[2..4], NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var g) &&
            byte.TryParse(clean[4..6], NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var b))
        {
            return [r, g, b];
        }

        return fallback;
    }

    private static TimeZoneInfo ResolverZonaHoraria(string? configuredId)
    {
        var candidates = new[]
        {
            configuredId,
            "America/Matamoros",
            "America/Monterrey",
            "America/Mexico_City",
            "Central Standard Time"
        };

        foreach (var id in candidates)
        {
            if (string.IsNullOrWhiteSpace(id)) continue;
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id.Trim());
            }
            catch (TimeZoneNotFoundException) { }
            catch (InvalidTimeZoneException) { }
        }

        return TimeZoneInfo.CreateCustomTimeZone("LocalFallback", TimeSpan.FromHours(-6), "UTC-6", "UTC-6");
    }
}
