namespace LimpiezaUrbana.API.Services;

// Bounded lock tables shared across requests. Separate domains avoid nested locks.
internal sealed class UserCacheGate
{
    public static readonly UserCacheGate Auth = new();
    public static readonly UserCacheGate Scope = new();
    private readonly SemaphoreSlim[] _locks = Enumerable.Range(0, 256)
        .Select(_ => new SemaphoreSlim(1, 1)).ToArray();

    public async Task<IDisposable> EnterAsync(int id)
    {
        var gate = _locks[(uint)id % _locks.Length];
        await gate.WaitAsync();
        return new Lease(gate);
    }

    private sealed class Lease(SemaphoreSlim gate) : IDisposable
    {
        public void Dispose() => gate.Release();
    }
}
