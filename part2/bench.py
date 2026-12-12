import statistics
import time

from inference import ModelRegistry

SAMPLE_20_WORDS = (
    "Daftar online puskesmas selalu gagal, aplikasinya error terus sebelum jam buka "
    "dan antrean pasien BPJS menumpuk di loket depan"
)
SAMPLE_40_WORDS = (SAMPLE_20_WORDS + " ") * 2


def measure(fn, runs=20):
    times = []
    for _ in range(runs):
        t0 = time.perf_counter()
        fn()
        times.append((time.perf_counter() - t0) * 1000)
    times.sort()
    p50 = statistics.median(times)
    p95 = times[min(len(times) - 1, int(0.95 * len(times)))]
    return round(p50, 2), round(p95, 2)


def main():
    reg = ModelRegistry(fake_mode=False)
    print(f"Device: {reg.device}")
    for model_id in ("bilstm", "indobert"):
        if not reg.ready.get(model_id):
            print(f"{model_id}: model belum tersedia, dilewati.")
            continue

        reg._cache.clear()
        p50_pred, p95_pred = measure(lambda: (reg._cache.clear(), reg.predict(SAMPLE_20_WORDS, model_id)))
        print(f"{model_id} predict (20 kata): p50={p50_pred} ms, p95={p95_pred} ms")

        p50_exp, p95_exp = measure(lambda: (reg._cache.clear(), reg.explain(SAMPLE_40_WORDS, model_id, max_words=40)))
        print(f"{model_id} explain (40 kata): p50={p50_exp} ms, p95={p95_exp} ms")


if __name__ == "__main__":
    main()
