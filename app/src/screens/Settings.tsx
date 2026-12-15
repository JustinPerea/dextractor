// Account settings screen (piece 6). Imports only library parts and layout primitives.
import { Card } from "../generated/library/Card/function.tsx";
import { TextField } from "../generated/library/TextField/function.tsx";
import { Select } from "../generated/library/Select/function.tsx";
import { Switch } from "../generated/library/Switch/function.tsx";
import { Checkbox } from "../generated/library/Checkbox/function.tsx";
import { Button } from "../generated/library/Button/function.tsx";
import { Grid, Stack, Cluster } from "./layout.tsx";
import type { SettingsData } from "./fixtures.ts";
import styles from "./screens.module.css";

export function Settings({ data }: { data: SettingsData }) {
  return (
    <main className={styles.screen} data-screen="settings">
      <h1 className={styles.title}>{data.title}</h1>
      <Grid min="md">
        {data.cards.map((c, i) => (
          <Card key={i} title={c.title}>
            <Stack gap="md">
              <p>{c.body}</p>
              {c.fields.map((f, j) => (
                <TextField key={j} id={`settings-field-${i}-${j}`} label={f.label} value={f.value} />
              ))}
            </Stack>
          </Card>
        ))}
      </Grid>
      <Card title={data.countryLabel}>
        <Select id="settings-country" label={data.countryLabel} options={data.countryOptions} value={data.countryValue} />
      </Card>
      <Card title={data.notificationsTitle}>
        <Stack gap="md">
          {data.switches.map((s, i) => (
            <Switch key={i} id={`settings-switch-${i}`} label={s.label} checked={s.checked} />
          ))}
        </Stack>
      </Card>
      <Card title={data.termsTitle}>
        <Checkbox id="settings-terms" label={data.terms.label} description={data.terms.description} checked={data.terms.checked} />
      </Card>
      <Cluster gap="md">
        <Button tone="secondary" label={data.actions.cancel} />
        <Button tone="danger" label={data.actions.delete} />
        <Button tone="primary" label={data.actions.save} />
      </Cluster>
    </main>
  );
}
