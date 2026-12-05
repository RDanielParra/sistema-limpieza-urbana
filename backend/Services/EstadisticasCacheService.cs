using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Primitives;

namespace LimpiezaUrbana.API.Services;

public interface IEstadisticasCacheService
{
    Task<T> GetOrCreateAsync<T>(string key, TimeSpan ttl, Func<Task<T>> factory);
    void InvalidateAll();
}

public sealed class EstadisticasCacheService : IEstadisticasCacheService, IDisposable
{
    private readonly IMemoryCache _cache;
    private readonly object _sync = new();
    private CancellationTokenSource _resetToken = new();

    public EstadisticasCacheService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public async Task<T> GetOrCreateAsync<T>(string key, TimeSpan ttl, Func<Task<T>> factory)
    {
        if (_cache.TryGetValue(key, out T? cached) && cached is not null)
        {
            return cached;
        }

        CancellationChangeToken changeToken;
        lock (_sync)
        {
            changeToken = new CancellationChangeToken(_resetToken.Token);
        }

        var value = await factory();

        var options = new MemoryCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = ttl
        };
        options.AddExpirationToken(changeToken);

        _cache.Set(key, value, options);
        return value;
    }

    public void InvalidateAll()
    {
        CancellationTokenSource oldToken;
        lock (_sync)
        {
            oldToken = _resetToken;
            _resetToken = new CancellationTokenSource();
        }

        try
        {
            oldToken.Cancel();
        }
        finally
        {
            oldToken.Dispose();
        }
    }

    public void Dispose()
    {
        _resetToken.Dispose();
    }
}
