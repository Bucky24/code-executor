import { Value, VALUE_TYPE } from "./types";

export function getValueAsBoolean(value: Value): boolean {
  let valid = false;
  if (value.type === VALUE_TYPE.FUNCTION) {
      if ("rawFn" in value) {
          valid = !!value.rawFn;
      } else {
          // if it's a compiled function it is by definition truthy
          valid = true;
      }
  } else if (value.type === VALUE_TYPE.NULL) {
      // no-op valid already false
  } else if (value.type === VALUE_TYPE.CLASS || value.type === VALUE_TYPE.LIST) {
    // truthy by default
    return true;
  } else { 
    valid = !!value.value;
  }

  return valid;
}