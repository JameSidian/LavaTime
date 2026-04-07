using System.Collections.Concurrent;

namespace SidianAgent.Core;

/// <summary>
/// Batches activity events in memory. Callers flush to <see cref="JsonLogWriter"/> when
/// <see cref="AddEvent"/> reports the batch is full or on shutdown.
/// </summary>
public sealed class EventBatcher
{
    private readonly ConcurrentQueue<ActivityEvent> _eventQueue = new();
    private readonly int _batchSize;

    public EventBatcher(int batchSize = 50)
    {
        if (batchSize < 1)
            throw new ArgumentOutOfRangeException(nameof(batchSize));
        _batchSize = batchSize;
    }

    public int PendingCount => _eventQueue.Count;

    /// <summary>
    /// Enqueues an event. Returns true when the queue has reached the configured batch size and should be flushed.
    /// </summary>
    public bool AddEvent(ActivityEvent evt)
    {
        _eventQueue.Enqueue(evt);
        return _eventQueue.Count >= _batchSize;
    }

    /// <summary>
    /// Removes all queued events and returns them. Order is FIFO.
    /// </summary>
    public ActivityEvent[] FlushEvents()
    {
        var list = new List<ActivityEvent>();
        while (_eventQueue.TryDequeue(out var e))
            list.Add(e);
        return list.ToArray();
    }
}
