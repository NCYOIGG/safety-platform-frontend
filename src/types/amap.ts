export interface AMapLngLat {
  getLng(): number
  getLat(): number
}

export interface AMapMouseEvent {
  lnglat: AMapLngLat
}

export interface AMapMarkerEvent {
  target: AMapMarker
}

export interface AMapMarker {
  getPosition(): AMapLngLat
  setPosition(position: [number, number]): void
  on(event: 'click' | 'dragend', handler: (event: AMapMarkerEvent) => void): void
}

export interface AMapInfoWindow {
  open(map: AMapMap, position: [number, number] | AMapLngLat): void
  close(): void
}

export interface AMapMap {
  add(overlays: AMapMarker | AMapMarker[]): void
  addControl(control: unknown): void
  clearMap(): void
  destroy(): void
  on(event: 'click', handler: (event: AMapMouseEvent) => void): void
  off(event: 'click', handler: (event: AMapMouseEvent) => void): void
  resize(): void
  setCenter(position: [number, number]): void
  setFitView(
    overlays?: AMapMarker[],
    immediately?: boolean,
    avoid?: [number, number, number, number],
    maxZoom?: number,
  ): void
  setZoom(zoom: number): void
}

export interface AMapGeocoderResult {
  regeocode?: {
    formattedAddress?: string
  }
  geocodes?: Array<{
    location?: AMapLngLat
  }>
}

export interface AMapGeocoder {
  getAddress(
    position: [number, number],
    callback: (status: string, result: AMapGeocoderResult | string) => void,
  ): void
  getLocation(
    address: string,
    callback: (status: string, result: AMapGeocoderResult | string) => void,
  ): void
}

export interface AMapNamespace {
  Map: new (
    container: HTMLElement,
    options: {
      center: [number, number]
      zoom: number
      viewMode?: '2D' | '3D'
      mapStyle?: string
    },
  ) => AMapMap
  Marker: new (options: {
    position: [number, number]
    draggable?: boolean
    cursor?: string
    content?: HTMLElement
    anchor?: string
    title?: string
  }) => AMapMarker
  InfoWindow: new (options: {
    content: HTMLElement
    anchor?: string
    offset?: unknown
    closeWhenClickMap?: boolean
  }) => AMapInfoWindow
  Pixel: new (x: number, y: number) => unknown
  Scale: new () => unknown
  ToolBar: new (options?: { position?: Record<string, string> }) => unknown
  Geocoder: new (options?: { city?: string; radius?: number }) => AMapGeocoder
}
