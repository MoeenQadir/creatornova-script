"use client";

import { ImageFilters } from "./ImageFilters";

/**
 * Landing entry points that open the shared filter workspace with a look
 * already chosen, so "black and white image" is one click away without a
 * second editor to maintain.
 */
export function BlackAndWhiteImage() {
  return (
    <ImageFilters
      initialPreset="bw"
      inputId="bw-file"
      fileName="black-and-white"
      emptyText="Choose a colour picture to turn it into black and white, then adjust contrast or switch to pure black and white."
    />
  );
}
