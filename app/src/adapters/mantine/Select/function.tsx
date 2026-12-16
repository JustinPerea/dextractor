// Select row from Mantine (MIT): Mantine's Select with our SelectProps. The
// dropdown is rendered without a portal and without flip (comboboxProps), so
// an open list stays inside the component's own tile, as our Base UI Select's
// does.
import { Select as MantineSelect } from "@mantine/core";
import "@mantine/core/styles/Input.layer.css";
import "@mantine/core/styles/Combobox.layer.css";
import "@mantine/core/styles/Popover.layer.css";
import "@mantine/core/styles/ScrollArea.layer.css";
import { MantineShell, bridge, part, rowMarks } from "../shared";
import styles from "./look.module.css";

export type SelectOption = { value: string; label: string };
export type SelectProps = {
  label: string;
  options: SelectOption[];
  value?: string;
  disabled?: boolean;
  forceState?: string;
  open?: boolean;
  id?: string;
};

export function Select({ label, options, value, disabled, forceState, open, id }: SelectProps) {
  return (
    <MantineShell>
      <MantineSelect
        classNames={{ root: styles.root, label: styles.label, input: styles.trigger, dropdown: styles.popup, option: styles.item }}
        attributes={{
          label: part("label", "label"),
          input: part("trigger", "value"),
          dropdown: part("popup"),
          option: part("item", "option"),
          // The options list scrolls past maxDropdownHeight, so options below
          // the fold are clipped inside it; the popup itself stays checked.
          options: { "data-scroll-container": "" },
        }}
        style={bridge()}
        // Mantine renders the open list beside the root, not inside it, so the
        // bridge is applied on the list too (its look-file class carries the
        // --adapter-* names, like .root).
        styles={{ dropdown: bridge() }}
        wrapperProps={rowMarks("Select", "default", forceState)}
        label={label}
        data={options}
        defaultValue={value ?? options[0]?.value}
        // The grid forces a state with forceState; where Mantine has a real
        // prop for it, the adapter sets that prop so Mantine draws its own state.
        disabled={disabled || forceState === "disabled"}
        defaultDropdownOpened={open}
        allowDeselect={false}
        withCheckIcon
        // No portal, and no flip or shift: the list opens below the trigger
        // inside the tile, which reserves room for it, instead of flipping
        // above the tile near the bottom of the page.
        comboboxProps={{ withinPortal: false, position: "bottom", offset: 4, middlewares: { flip: false, shift: false } }}
        // The tile leaves about 190 px below the trigger for an open list (160
        // for the options plus the dropdown's padding); past that Mantine scrolls
        // the list (its default, 250 px, overruns the tile when long copy wraps).
        maxDropdownHeight={160}
        // The dropdown's scrollbar thumb transitions background-color in Mantine's
        // own CSS; map it to a look-file class so the motion tokens can reach it.
        scrollAreaProps={{ classNames: { thumb: styles.thumb } }}
        id={id}
      />
    </MantineShell>
  );
}
