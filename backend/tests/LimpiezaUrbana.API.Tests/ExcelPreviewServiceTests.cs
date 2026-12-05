using System.Text;
using LimpiezaUrbana.API.Services;
using Microsoft.Extensions.Configuration;
using NPOI.XSSF.UserModel;
using Xunit;

namespace LimpiezaUrbana.API.Tests;

public sealed class ExcelPreviewServiceTests
{
    static ExcelPreviewServiceTests()
    {
        Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
    }

    private static ExcelPreviewService CreateService()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>())
            .Build();
        return new ExcelPreviewService(config);
    }

    private static void WriteRealSheetHeader(XSSFSheet sh, string fechaTexto)
    {
        sh.CreateRow(1).CreateCell(0).SetCellValue(fechaTexto);

        // Encabezado real con 2 subfilas para códigos de actividad (B+M=BM, L+M=LM, L+A=LA, etc.)
        var header = sh.CreateRow(3);
        header.CreateCell(0).SetCellValue("No. Cuadrilla");
        header.CreateCell(1).SetCellValue("Ubicación");
        header.CreateCell(2).SetCellValue("Actividad Realizada");
        header.CreateCell(11).SetCellValue("Solicitado");
        header.CreateCell(12).SetCellValue("ML");
        header.CreateCell(13).SetCellValue("M2");
        header.CreateCell(14).SetCellValue("M3");
        header.CreateCell(15).SetCellValue("KG");

        var sub1 = sh.CreateRow(4);
        var sub2 = sh.CreateRow(5);
        string[] codigos = ["BM", "CZ", "PB", "LB", "LE", "LT", "LR", "LM", "LA"];
        for (int i = 0; i < codigos.Length; i++)
        {
            sub1.CreateCell(2 + i).SetCellValue(codigos[i][0].ToString());
            sub2.CreateCell(2 + i).SetCellValue(codigos[i][1].ToString());
        }
    }

    private static MemoryStream BuildSampleWorkbook()
    {
        using var wb = new XSSFWorkbook();

        // Hoja 5: fecha correcta Abril 2026
        var sh5 = (XSSFSheet)wb.CreateSheet("5");
        WriteRealSheetHeader(sh5, "Fecha: 05 de Abril de 2026");

        var r1 = sh5.CreateRow(6);
        r1.CreateCell(0).SetCellValue("3");
        r1.CreateCell(1).SetCellValue("Av. Reforma   y   Calle  15");
        r1.CreateCell(2).SetCellValue("X"); // BM
        r1.CreateCell(9).SetCellValue("X"); // LM
        r1.CreateCell(11).SetCellValue("CIGA 0724-2026");
        r1.CreateCell(12).SetCellValue(450);
        r1.CreateCell(13).SetCellValue(120);
        r1.CreateCell(14).SetCellValue(14);
        r1.CreateCell(15).SetCellValue(999999); // Debe ser ignorado y recalculado a 1650 kg

        var r2 = sh5.CreateRow(7);
        r2.CreateCell(0).SetCellValue("7");
        r2.CreateCell(1).SetCellValue("Blvd. Colosio Km 4");
        r2.CreateCell(10).SetCellValue("X"); // LA
        r2.CreateCell(5).SetCellValue("Animal Muerto, Cacharros");
        r2.CreateCell(11).SetCellValue("OFICIO SP-2026/088");
        r2.CreateCell(12).SetCellValue(0);
        r2.CreateCell(13).SetCellValue(0);
        r2.CreateCell(14).SetCellValue(7);
        r2.CreateCell(15).SetCellValue(0);

        sh5.CreateRow(8).CreateCell(1).SetCellValue("TOTAL");

        // Hoja 6: fecha correcta Abril 2026 (para mayoría del libro)
        var sh6 = (XSSFSheet)wb.CreateSheet("6");
        WriteRealSheetHeader(sh6, "Fecha: 06 de Abril de 2026");
        var r6 = sh6.CreateRow(6);
        r6.CreateCell(0).SetCellValue("2");
        r6.CreateCell(1).SetCellValue("Parque Viveros");
        r6.CreateCell(4).SetCellValue("X"); // PB
        r6.CreateCell(11).SetCellValue("Recorrido Diario");
        r6.CreateCell(14).SetCellValue(1);

        // Hoja 7: fecha fantasma (año equivocado 2025 en libro de Abril 2026)
        var sh7 = (XSSFSheet)wb.CreateSheet("7");
        WriteRealSheetHeader(sh7, "Fecha: 07 de Noviembre de 2025");
        var r7 = sh7.CreateRow(6);
        r7.CreateCell(0).SetCellValue("1");
        r7.CreateCell(1).SetCellValue("Escuela Primaria Benito Juarez");
        r7.CreateCell(3).SetCellValue("X"); // CZ
        r7.CreateCell(11).SetCellValue("Recorrido Diario");
        r7.CreateCell(14).SetCellValue(2.5);

        // Hoja resumen que debe ignorarse
        var shMensual = wb.CreateSheet("Mensual");
        shMensual.CreateRow(0).CreateCell(0).SetCellValue("Resumen");

        var ms = new MemoryStream();
        wb.Write(ms, leaveOpen: true);
        ms.Position = 0;
        return ms;
    }

    [Fact]
    public void ProcesarArchivo_LeeHojasValidas_RecalculaKg_DetectaLmLaYNormalizaFechasFantasma()
    {
        var service = CreateService();
        using var stream = BuildSampleWorkbook();

        var result = service.ProcesarArchivo(stream, "04.- Reporte Diario Abril 2026.xlsx");

        Assert.Equal(4, result.Mes);
        Assert.Equal(2026, result.Anio);
        Assert.Equal(3, result.TotalHojasLeidas);
        Assert.Equal(4, result.Registros.Count);

        var reg1 = result.Registros[0];
        Assert.Equal(new DateOnly(2026, 4, 5), reg1.Fecha);
        Assert.Equal(3, reg1.NoCuadrilla);
        Assert.Equal("Av. Reforma y Calle 15", reg1.Ubicacion);
        Assert.Equal("CIGA", reg1.Categoria);
        Assert.Contains("BM", reg1.Actividades);
        Assert.Contains("LM", reg1.Actividades);
        Assert.Equal(1650m, reg1.Kg);

        var reg2 = result.Registros[1];
        Assert.Equal("OFICIO", reg2.Categoria);
        Assert.Contains("LA", reg2.Actividades);
        Assert.Contains("Animal Muerto", reg2.Actividades);
        Assert.Contains("Cacharros", reg2.Actividades);
        Assert.Equal(825m, reg2.Kg);

        var reg4 = result.Registros[3];
        // Fecha fantasma 2025-11-07 ajustada al periodo 2026-04-07
        Assert.Equal(new DateOnly(2026, 4, 7), reg4.Fecha);
        Assert.NotEmpty(result.Advertencias);
    }
}
