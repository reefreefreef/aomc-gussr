import { useEffect, useState, useRef } from 'react';
const { CRS, Transformation, Canvas, TileLayer, Util, Control, Marker, circleMarker } = L;
import { useAuth } from './API';

import L from "leaflet";

let heatPluginPromise;

function loadHeatPlugin() {
    if (L.heatLayer) return Promise.resolve();

    window.L = L;

    if (!heatPluginPromise) {
        heatPluginPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "/leaflet-heat.js";
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    return heatPluginPromise;
}


export default function AlgotMap({ options }) {



    const { bearerToken, getGuess } = useAuth();



    var previousMarker = null;

    useEffect(() => {
        if (bearerToken) {

            getGuess(1, (e) => {

                if (options.setPrevious) {
                    options.setPrevious(e.previousGuess)
                }
            })
        }
    }, [bearerToken])

    const mapRef = useRef(null);



    useEffect(() => {

        if (!mapRef.current || bearerToken === "null") return;

        let cancelled = false;

        const scaleFactor = 1 / Math.pow(2, 7);

        const MinecraftCRS = Object.create(CRS.Simple);
        Object.assign(MinecraftCRS, {
            transformation: new Transformation(
                scaleFactor, 0,
                scaleFactor, 0
            )
        });

        const canvasRenderer = new Canvas({
            tolerance: 5
        });
       
const BASE = 'https://map.diorite.xyz';
const DIM = 'overworld';   // your dimension
const SUFFIX = 'webp';      // check "Get a tile image by hash" for the real suffix
const BLOCK = 16;          // 16x16 = 256 tiles per request (limit is 4096)

const HashedTiles = L.GridLayer.extend({
  initialize(opts) {
    L.GridLayer.prototype.initialize.call(this, opts);
    this._blocks = new Map(); // "z:bx:by" -> Promise<Map<"x:y", hash>>
  },

  _block(z, x, y) {
    z = Math.max(8-z,0)
    const bx = Math.floor(x / BLOCK), by = Math.floor(y / BLOCK);
    const key = `${z}:${bx}:${by}`;
    if (!this._blocks.has(key)) {
      const q = new URLSearchParams({
        minX: bx * BLOCK, minY: by * BLOCK,
        maxX: bx * BLOCK + BLOCK - 1, maxY: by * BLOCK + BLOCK - 1,
        // rev, v: add if you want a pinned/cacheable revision
      });
      const p = fetch(`${BASE}/api/dimensions/${DIM}/tiles/${z}/hashes?${q}`)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(j => new Map(j.tiles.map(t => [`${t.x}:${t.y}`, t.hash])))
        .catch(e => { this._blocks.delete(key); throw e; });
      this._blocks.set(key, p);
    }
    return this._blocks.get(key);
  },

  createTile(coords, done) {
    const img = document.createElement('img');
    const { x, y, z } = coords;
    this._block(z, x, y).then(map => {
      const hash = map.get(`${x}:${y}`);
      if (!hash) return done(null, img);          // empty tile
      img.onload = () => done(null, img);
      img.onerror = e => done(e, img);
      img.src = `${BASE}/blobs/${hash}.${SUFFIX}`;
    }).catch(e => done(e, img));
    return img;
  },
});

const map = L.map('map', {
  crs: MinecraftCRS,
  minZoom: 0, maxZoom: 16,
});
new HashedTiles({
  tileSize: 1024,
  noWrap: true,
  minZoom: 0,
  maxZoom: 16,
  maxNativeZoom: 8,
}).addTo(map);
map.setView([0, 0], 0);


        if (options.input && !options.previous) {
            var userSelect = L.marker([0, 0], { draggable: true }).addTo(map);
            userSelect.on('drag', function (e) {
                var position = userSelect.getLatLng();
                options.input({
                    x: position.lng,
                    y: position.lat
                })

            });

            map.on('click', function (e) {
                var lat = e.latlng.lat;
                var lng = e.latlng.lng;
                userSelect.setLatLng([lat, lng])
                options.input({
                    x: lng,
                    y: lat
                })
            });
        }

        if (options.answer) {

            const answerCoords = options.answer
            var previousSelection = L.circleMarker([answerCoords.y, answerCoords.x]).addTo(map);

            previousSelection.bindTooltip("Answer")

            if (options.answer && !options.ownGuess) map.flyTo(previousSelection.getLatLng());
        }

        if (options.otherGuesses) {
            for (let i = 0; i < options.otherGuesses.length; i++) {
                const guess = options.otherGuesses[i];
                const guessCoords = JSON.parse(guess.guess)

                var previousSelection = L.marker([guessCoords.y, guessCoords.x]).addTo(map);

                previousSelection.bindTooltip(guess.user)
            }
        }


        if (options.previous) {

            var previousSelection = L.circleMarker([options.previous.y, options.previous.x], {
                fillColor: "#0f0"
            }).addTo(map);

            map.setView([options.previous.y, options.previous.x])

            previousSelection.bindTooltip("Current Selection")

        }
        if (options.heatmap) {
            loadHeatPlugin().then(() => {
                if (cancelled || !map._panes?.overlayPane) return;

                if (true) {
                    const points = options.heatmap.map(({ x, y }) => [y, x, 15]);

                    L.heatLayer(points, {
                        radius: 60,
                        blur: 20,
                        gradient: {0: 'yellow', 1: 'red'},
                        minOpacity: 0.3,
                    }).addTo(map);
                }
            })
        }










        map.whenReady(async () => {




            if (options.ownGuess) {
                var latlngs = [
                    [options.ownGuess.own.y, options.ownGuess.own.x],
                    [options.ownGuess.answer.y, options.ownGuess.answer.x]
                ];

                var polyline = L.polyline(latlngs, { color: 'red' }).addTo(map);
                map.flyToBounds(polyline.getBounds().pad(0.5));
            }

            setTimeout(() => {
                map.invalidateSize();
            }, 50);
        })
        return () => {
            cancelled = true;
            map.remove();
        };
    }, [
        options.previous,
        options.ownGuess,
        bearerToken,
        options.answer,
        options.heatmap,
    ]);


    return (<div style={options.combinedStyle}ref={mapRef} id="map"></div>)
}
