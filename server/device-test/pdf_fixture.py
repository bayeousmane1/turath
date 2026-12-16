"""Two tiny generated pages for checking the native page controls in isolation."""
def write(path):
    objects=[
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>',
    ]
    for content in (5,6):
        objects.append(('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 480] '
                        '/Resources << /Font << /F1 7 0 R >> >> '
                        f'/Contents {content} 0 R >>').encode())
    for i in [1,2]:
        body=('0.97 0.96 0.90 rg 0 0 360 480 re f '
              '0.05 0.24 0.20 rg 18 18 324 444 re f '
              '0.98 0.85 0.64 rg BT /F1 21 Tf 60 345 Td (TURATH  /  PDF) Tj '
              f'0 -70 Td /F1 16 Tf (Test de lecture  -  page {i}) Tj ET\n').encode()
        objects.append(f'<< /Length {len(body)} >>\nstream\n'.encode()+body+b'endstream')
    objects.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
    data=bytearray(b'%PDF-1.4\n')
    offsets=[]
    for i,obj in enumerate(objects,1):
        offsets.append(len(data))
        data.extend(f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n')
    offset=len(data)
    data.extend(b'xref\n0 8\n0000000000 65535 f \n')
    for pos in offsets:
        data.extend(f'{pos:010} 00000 n \n'.encode())
    data.extend(f'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n{offset}\n%%EOF\n'.encode())
    path.write_bytes(data)
