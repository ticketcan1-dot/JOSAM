/** How a photo is framed in the admin: the point to keep in view (x, y, in %) and how close (z, 1 to 3). */
export const framed = (photo) => (photo ? { objectPosition: `${photo.x}% ${photo.y}%`, transformOrigin: `${photo.x}% ${photo.y}%`, scale: photo.z } : undefined);
