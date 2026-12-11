"""Rebuild visits for an existing selection using only its timestamps and local GPS metadata."""
import argparse
import json
import math
from collections import Counter
from pathlib import Path


def distance_metres(first, other):
    lat1, lat2 = (math.radians(row['lat']) for row in (first, other))
    delta_lon = math.radians(other['lon'] - first['lon'])
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lon / 2) ** 2
    return 12_742_000 * math.asin(min(1, math.sqrt(h)))


def group_visits(photos, coordinates):
    groups = []
    for photo in sorted(photos, key=lambda p: (p['takenAt'], p['id'])):
        photo.pop('poiName', None)
        if not groups or distance_metres(coordinates[groups[-1][0]['id']], coordinates[photo['id']]) > 500:
            groups.append([])
        groups[-1].append(photo)

    visits = []
    for group in groups:
        name = Counter(p['town'] for p in group).most_common(1)[0][0]
        if len(group) > 10:
            group = [group[round(i * (len(group) - 1) / 9)] for i in range(10)]
        visits.append(dict(id='visit-' + group[0]['id'], name=name.replace('上野公園', '上野公园'),
                           cover=group[(len(group) - 1) // 2]['id'], photos=group))
    return visits


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('metadata', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    days = json.loads(args.manifest.read_text())
    coordinates = {Path(r['file']).stem: r for r in json.loads(args.metadata.read_text())}
    for day in days:
        # A reviewed map label applies to the same ordered set of shooting locations.
        reviewed = {tuple(p['id'] for p in v['photos']): v for v in day['places'] if v.get('mapLabel')}
        day['places'] = group_visits([p for v in day['places'] for p in v['photos']], coordinates)
        for visit in day['places']:
            original = reviewed.get(tuple(p['id'] for p in visit['photos']), {})
            for key in ('mapLabel', 'compactLabel'):
                if key in original:
                    visit[key] = original[key]
    args.output.write_text(json.dumps(days, ensure_ascii=False, indent=2) + '\n')
