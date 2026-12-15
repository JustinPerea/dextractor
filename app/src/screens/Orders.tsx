// Orders screen (piece 6). Imports only library parts and layout primitives.
import { Tabs } from "../generated/library/Tabs/function.tsx";
import { TextField } from "../generated/library/TextField/function.tsx";
import { Select } from "../generated/library/Select/function.tsx";
import { Button } from "../generated/library/Button/function.tsx";
import { Table } from "../generated/library/Table/function.tsx";
import { EmptyState } from "../generated/library/EmptyState/function.tsx";
import { Stack, Cluster } from "./layout.tsx";
import type { OrdersData } from "./fixtures.ts";
import styles from "./screens.module.css";

const ICON = { download: "↓" } as const;

export function Orders({ data }: { data: OrdersData }) {
  return (
    <main className={styles.screen} data-screen="orders">
      <h1 className={styles.title}>{data.title}</h1>
      <Tabs label="Order status" items={data.tabs} />
      <Cluster gap="md">
        <TextField id="orders-search" label={data.searchLabel} value={data.searchValue} />
        <Select id="orders-status" label={data.statusLabel} options={data.statusOptions} value={data.statusValue} />
        <Button tone="secondary" label={data.exportLabel} icon={ICON.download} />
      </Cluster>
      <Stack gap="md">
        {data.rows.length ? (
          <Table caption={data.caption} selectable rows={data.rows} />
        ) : (
          data.empty && <EmptyState title={data.empty.title} body={data.empty.body} actionLabel={data.empty.actionLabel} />
        )}
      </Stack>
    </main>
  );
}
