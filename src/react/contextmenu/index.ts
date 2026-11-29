export { ContextMenu, type ContextMenuProps } from "./ContextMenu.js";
// ContextMenu's parts are Menu's; named here too, for server components (they can't dot into ContextMenu.Item).
export { MenuItem as ContextMenuItem, MenuRadioGroup as ContextMenuRadioGroup, MenuRadioItem as ContextMenuRadioItem, MenuLabel as ContextMenuLabel, MenuSeparator as ContextMenuSeparator } from "../menu/Menu.js";
export { MenuCheckboxItem as ContextMenuCheckboxItem, MenuSub as ContextMenuSub, MenuSubTrigger as ContextMenuSubTrigger, MenuSubContent as ContextMenuSubContent } from "../menu/Menu.js";
