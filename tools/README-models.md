# Converting a case CAD file

`models/constellation.json` was made from AEBoards' render STEP files:

1. Mesh each STEP part with gmsh (`pip install gmsh`): max element 8 mm, curvature refinement 6, binary STL.
2. With trimesh, merge vertices and move into the viewer's deck frame
   (x right, y up from the plate top, z towards the typist, origin at the key-area centre):
   `[[1,0,0,-152.4],[0,0,1,-1.5],[0,-1,0,-47.625]]` for the Constellation.
3. Write `models/constellation.json`: per part (top, bottom, accents, weight, plate), positions as
   little-endian int16 in 0.01 mm units and triangle indices as uint16, both base64. No normals;
   the viewer computes creased normals on load.
