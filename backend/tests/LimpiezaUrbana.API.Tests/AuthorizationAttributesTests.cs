using System.Reflection;
using LimpiezaUrbana.API.Controllers;
using Microsoft.AspNetCore.Authorization;
using Xunit;

namespace LimpiezaUrbana.API.Tests;

public sealed class AuthorizationAttributesTests
{
    private static string[] ParseRoles(MemberInfo member)
    {
        var attr = member.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(attr);
        Assert.False(string.IsNullOrWhiteSpace(attr!.Roles));
        return attr.Roles!
            .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
    }

    [Fact]
    public void UsuariosController_SoloPermiteDesarrollador()
    {
        var roles = ParseRoles(typeof(UsuariosController));
        Assert.Equal(["Desarrollador"], roles);
    }

    [Fact]
    public void EstadisticasController_PermiteAnalistaCoordinadorJefaturaDesarrollador_YNoCapturador()
    {
        var roles = ParseRoles(typeof(EstadisticasController));
        Assert.Contains("Analista", roles);
        Assert.Contains("Coordinador", roles);
        Assert.Contains("Jefatura", roles);
        Assert.Contains("Desarrollador", roles);
        Assert.DoesNotContain("Capturador", roles);
    }

    [Fact]
    public void ReportesController_EliminarCarga_SoloDesarrollador_YSolicitarEliminacion_SoloCapturador()
    {
        var deleteMethod = typeof(ReportesController).GetMethod(nameof(ReportesController.EliminarCarga))!;
        Assert.Equal(["Desarrollador"], ParseRoles(deleteMethod));

        var solicitarMethod = typeof(ReportesController).GetMethod(nameof(ReportesController.SolicitarEliminacion))!;
        Assert.Equal(["Capturador"], ParseRoles(solicitarMethod));

        var aprobarMethod = typeof(ReportesController).GetMethod(nameof(ReportesController.AprobarSolicitud))!;
        Assert.Equal(["Desarrollador"], ParseRoles(aprobarMethod));

        var rechazarMethod = typeof(ReportesController).GetMethod(nameof(ReportesController.RechazarSolicitud))!;
        Assert.Equal(["Desarrollador"], ParseRoles(rechazarMethod));
    }

    [Fact]
    public void HealthController_EsAllowAnonymous()
    {
        var getMethod = typeof(HealthController).GetMethod(nameof(HealthController.Get))!;
        Assert.NotNull(getMethod.GetCustomAttribute<AllowAnonymousAttribute>());
    }
}
