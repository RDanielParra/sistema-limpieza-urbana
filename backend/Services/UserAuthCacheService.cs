using System.Collections.Concurrent;
using Microsoft.Extensions.Caching.Memory;

namespace LimpiezaUrbana.API.Services;

public readonly record struct UserAuthState(bool Activo, string Rol, int TokenVersion);

public interface IUserAuthCacheService
{
    Task<UserAuthState> GetOrLoadAsync(int userId, Func<Task<UserAuthState>> loader);
    void Invalidate(int userId);
}

/// <summary>
/// Coordina la lectura/escritura de la caché de estado de autenticación por usuario
/// usando <see cref="UserCacheGate.Auth"/> (compartido con las mutaciones de cuenta)
/// y un contador de época por usuario, evitando que una validación JWT concurrente
/// acepte una entrada previa al cambio o publique una lectura obsoleta tras una revocación.
/// </summary>
public sealed class UserAuthCacheService : IUserAuthCacheService
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(45);

    private readonly IMemoryCache _cache;
    private readonly ConcurrentDictionary<int, UserGate> _gates = new();

    public UserAuthCacheService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public async Task<UserAuthState> GetOrLoadAsync(int userId, Func<Task<UserAuthState>> loader)
    {
        using var authLock = await UserCacheGate.Auth.EnterAsync(userId);
        var key = BuildKey(userId);
        var gate = _gates.GetOrAdd(userId, _ => new UserGate());

        long epochBefore;
        lock (gate.Sync)
        {
            if (_cache.TryGetValue(key, out UserAuthState cached))
            {
                return cached;
            }
            epochBefore = gate.Epoch;
        }

        var loaded = await loader();

        lock (gate.Sync)
        {
            if (gate.Epoch == epochBefore)
            {
                _cache.Set(key, loaded, CacheTtl);
            }
        }

        return loaded;
    }

    public void Invalidate(int userId)
    {
        var key = BuildKey(userId);
        var gate = _gates.GetOrAdd(userId, _ => new UserGate());

        lock (gate.Sync)
        {
            gate.Epoch++;
            _cache.Remove(key);
        }
    }

    private static string BuildKey(int userId) => $"usuario_auth_{userId}";

    private sealed class UserGate
    {
        public object Sync { get; } = new();
        public long Epoch { get; set; }
    }
}
