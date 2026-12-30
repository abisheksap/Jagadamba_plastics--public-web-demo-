"""Trace the supplied company artwork for the moulded 3D marks. Requires Pillow."""
from pathlib import Path
import json
import math
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def simplify(points, epsilon=.45):
    if len(points) < 3:
        return points
    start, end = points[0], points[-1]
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy)
    distances = [abs(dy * (x-start[0]) - dx * (y-start[1])) / length if length else math.dist(start, (x,y)) for x,y in points]
    index = max(range(len(points)), key=distances.__getitem__)
    if distances[index] <= epsilon:
        return [start, end]
    return simplify(points[:index+1], epsilon)[:-1] + simplify(points[index:], epsilon)


def area(path):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(path, path[1:]+path[:1])) / 2


def contains(path, point):
    x,y = point
    inside = False
    for (ax,ay),(bx,by) in zip(path,path[1:]+path[:1]):
        if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax:
            inside = not inside
    return inside


def trace(image, colored=False):
    image = image.convert('RGBA')
    if colored:
        image.thumbnail((320,320), Image.Resampling.LANCZOS)
    w,h = image.size
    mask = {(x,y) for y in range(h) for x in range(w) if (lambda p: p[3]>127 and (not colored or min(p[:3])<170))(image.getpixel((x,y)))}
    edges = {}
    for x,y in mask:
        for neighbor,start,end in [((x,y-1),(x,y),(x+1,y)),((x+1,y),(x+1,y),(x+1,y+1)),((x,y+1),(x+1,y+1),(x,y+1)),((x-1,y),(x,y+1),(x,y))]:
            if neighbor not in mask:
                edges.setdefault(start, []).append(end)
    loops = []
    while edges:
        start = min(edges)
        point, previous, path = start, (start[0]-1,start[1]), []
        while True:
            path.append(point)
            candidates = edges[point]
            dx,dy = point[0]-previous[0],point[1]-previous[1]
            def turn(candidate):
                nx,ny = candidate[0]-point[0],candidate[1]-point[1]
                return {(1,0):0,(0,1):1,(-1,0):2,(0,-1):3}[(dx*nx+dy*ny,dx*ny-dy*nx)]
            next_point = min(candidates, key=turn)
            candidates.remove(next_point)
            if not candidates:
                del edges[point]
            previous,point = point,next_point
            if point == start:
                break
        if abs(area(path)) < 3:
            continue
        split = max(range(len(path)), key=lambda i: math.dist(path[0],path[i]))
        path = simplify(path[:split+1])[:-1]+simplify(path[split:]+[path[0]])[:-1]
        if len(path)>2:
            loops.append(path)
    xs=[x for path in loops for x,y in path];ys=[y for path in loops for x,y in path]
    left,right,top,bottom=min(xs),max(xs),min(ys),max(ys)
    height=bottom-top
    def normalized(path):
        return [[round((x-(left+right)/2)/height,5),round(((top+bottom)/2-y)/height,5)] for x,y in path]
    shapes=[{'outer':path,'holes':[]} for path in loops if area(path)>0]
    for hole in (path for path in loops if area(path)<0):
        parents=[shape for shape in shapes if contains(shape['outer'],hole[0])]
        if parents:
            min(parents,key=lambda shape:abs(area(shape['outer'])))['holes'].append(hole)
    return {'aspect':round((right-left)/height,5),'shapes':[{'outer':normalized(shape['outer']),'holes':[normalized(hole) for hole in shape['holes']]} for shape in shapes]}


logo=trace(Image.open(ROOT/'public/images/logo.png'), colored=True)
wordmark=trace(Image.open(ROOT/'scripts/model-assets/tank-label.png').crop((80,0,260,75)))
target=ROOT/'scripts/model-assets/brand-outline.json'
target.write_text(json.dumps({'source':'Existing JP company logo and photograph-derived Jagadamba wordmark','logo':logo,'wordmark':wordmark},separators=(',',':'))+'\n',encoding='utf-8')
print(f'Wrote {target.name}: {len(logo["shapes"])} logo contours, {len(wordmark["shapes"])} wordmark contours')
