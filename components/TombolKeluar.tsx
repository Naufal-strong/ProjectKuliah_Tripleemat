import { keluar } from "@/app/(auth)/actions";

export function TombolKeluar() {
  return (
    <form action={keluar}>
      <button
        type="submit"
        className="text-xs font-medium text-text-2 hover:text-text-1 underline px-2 py-1 rounded"
      >
        Keluar
      </button>
    </form>
  );
}
