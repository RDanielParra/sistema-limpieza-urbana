using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Services;
using Xunit;

namespace LimpiezaUrbana.API.Tests;

public sealed class AnalistaScopeAndCatalogosTests
{
    [Fact]
    public void AplicarRestriccionesFiltro_IntersectaCategoriasPermitidas()
    {
        var scope = new AnalistaScope
        {
            CategoriasPermitidasIds = [2, 3]
        };

        var filtroSinCats = new EstadisticasFiltroQuery();
        Assert.True(AnalistaScopeService.AplicarRestriccionesFiltro(filtroSinCats, scope));
        Assert.Equal([2, 3], filtroSinCats.CategoriaIds!);

        var filtroParcial = new EstadisticasFiltroQuery { CategoriaIds = [1, 3] };
        Assert.True(AnalistaScopeService.AplicarRestriccionesFiltro(filtroParcial, scope));
        Assert.Equal([3], filtroParcial.CategoriaIds!);

        var filtroProhibido = new EstadisticasFiltroQuery { CategoriaIds = [1, 4] };
        Assert.False(AnalistaScopeService.AplicarRestriccionesFiltro(filtroProhibido, scope));
        Assert.Equal([-1], filtroProhibido.CategoriaIds!);
    }

    [Fact]
    public void AplicarRestriccionesFiltro_RecortaFechasYBloqueaPeriodosFueraDeAlcance()
    {
        var scope = new AnalistaScope
        {
            FechaInicioPermitida = new DateOnly(2025, 1, 1),
            FechaFinPermitida = new DateOnly(2025, 6, 30)
        };

        var filtroAnio2025 = new EstadisticasFiltroQuery { Anio = 2025 };
        Assert.True(AnalistaScopeService.AplicarRestriccionesFiltro(filtroAnio2025, scope));
        Assert.Equal(new DateOnly(2025, 1, 1), filtroAnio2025.FechaInicio);
        Assert.Equal(new DateOnly(2025, 6, 30), filtroAnio2025.FechaFin);
        Assert.Null(filtroAnio2025.Anio);

        var filtroAnio2026 = new EstadisticasFiltroQuery { Anio = 2026 };
        Assert.False(AnalistaScopeService.AplicarRestriccionesFiltro(filtroAnio2026, scope));
    }

    [Theory]
    [InlineData("ciga", "CIGA")]
    [InlineData("  recorrido   diario ", "Recorrido Diario")]
    [InlineData("Descacharrización", "Descacharrizacion")]
    [InlineData("feria/expomex", "Feria / Expomex")]
    [InlineData("Categoria Inventada 123", "Otros")]
    [InlineData("", "Otros")]
    public void NormalizarCategoriaOficial_MapeaAlCatalogoOficial(string entrada, string esperado)
    {
        Assert.Equal(esperado, ReportesPersistenceService.NormalizarCategoriaOficial(entrada));
    }

    [Fact]
    public void NormalizarActividadesRegistro_SeparaComasCompactaEspaciosYEliminaDuplicados()
    {
        var resultado = ReportesPersistenceService
            .NormalizarActividadesRegistro(["bm, cz", "  animal   muerto ", "ANIMAL MUERTO", "lm"])
            .ToList();

        Assert.Equal(["BM", "CZ", "ANIMAL MUERTO", "LM"], resultado);
    }

    [Fact]
    public void BrandingConfig_ParseHexRgb_ParseaYUsaFallbackSeguro()
    {
        Assert.Equal(new byte[] { 0x72, 0x1B, 0x3A }, BrandingConfig.ParseHexRgb("#721B3A", [0, 0, 0]));
        Assert.Equal(new byte[] { 0x10, 0x20, 0x30 }, BrandingConfig.ParseHexRgb("invalido", [0x10, 0x20, 0x30]));
    }
}
