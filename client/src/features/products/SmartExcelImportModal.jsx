import { useState } from 'react';
import { RefreshCw, X, Upload, AlertCircle, FileSpreadsheet, Check } from 'lucide-react';
import { API } from '../../api/config';
import { t } from '../../shared/t';
import { loadXLSXLib } from '../../shared/xlsx';
import { api } from '../../api/http.js';

export const SmartExcelImportModal = ({ isOpen, onClose, onImportSuccess, tenantId, user }) => {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [loading, setLoading] = useState(false);
  const [resultStats, setResultStats] = useState(null);
  const [error, setError] = useState(null);

  const targetFields = [
    { key: 'name', label: 'Nombre del Producto / Modelo', required: true, keywords: ['nombre', 'producto', 'modelo', 'device', 'description', 'descripción', 'item'] },
    { key: 'model', label: 'Modelo (agrupador)', required: false, keywords: ['model', 'modelo base', 'familia', 'linea', 'device model'] },
    { key: 'variant', label: 'Variante (RAM/Color/Almac.)', required: false, keywords: ['variante', 'variant', 'version', 'versión', 'color', 'ram', 'storage', 'almacenamiento', 'capacidad'] },
    { key: 'reference', label: 'Referencia / Código SKU', required: false, keywords: ['referencia', 'sku', 'código', 'codigo', 'ref', 'part', 'id'] },
    { key: 'category', label: 'Categoría', required: false, keywords: ['categoría', 'categoria', 'tipo', 'grupo', 'category'] },
    { key: 'manufacturer', label: 'Marca / Fabricante', required: false, keywords: ['marca', 'fabricante', 'vendor', 'brand', 'make'] },
    { key: 'base_value', label: 'Precio / Costo Base', required: false, keywords: ['precio', 'costo', 'valor', 'monto', 'price', 'cost'] },
    { key: 'serial_number', label: 'Número de Serie (S/N)', required: false, keywords: ['serie', 'sn', 'serial', 'numero de serie', 's/n', 'nro serie'] },
    { key: 'imei1', label: 'IMEI 1 (Dispositivo)', required: false, keywords: ['imei', 'imei1', 'imei 1', 'celular imei'] },
    { key: 'imei2', label: 'IMEI 2 (Opcional Dual SIM)', required: false, keywords: ['imei2', 'imei 2', 'segundo imei'] },
  ];

  const handleFileUpload = async (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setError(null);
    setLoading(true);

    try {
      const XLSX = await loadXLSXLib();
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

          if (data.length === 0) {
            setError('El archivo Excel está vacío o no tiene un formato válido.');
            setLoading(false);
            return;
          }

          const detectedHeaders = Object.keys(data[0]);
          setHeaders(detectedHeaders);
          setRawRows(data);

          // Auto-Matching Algorithm
          const initialMapping = {};
          targetFields.forEach(field => {
            const match = detectedHeaders.find(h => {
              const normalized = h.toLowerCase().trim();
              return field.keywords.some(kw => normalized.includes(kw));
            });
            initialMapping[field.key] = match || '';
          });

          setMapping(initialMapping);
          setStep(2);
        } catch (err) {
          console.error(err);
          setError('Error procesando el archivo Excel: ' + err.message);
        } finally {
          setLoading(false);
        }
      };
      reader.readAsBinaryString(uploadedFile);
    } catch (libErr) {
      console.error(libErr);
      setError('Error al cargar el motor de lectura Excel: ' + libErr.message);
      setLoading(false);
    }
  };

  const getMappedItems = () => {
    return rawRows.map(row => {
      const item = {};
      Object.keys(mapping).forEach(targetKey => {
        const excelCol = mapping[targetKey];
        if (excelCol && row[excelCol] !== undefined && row[excelCol] !== '') {
          item[targetKey] = row[excelCol];
        }
      });
      // Force name to be the concatenation of manufacturer (Marca) and model (Modelo)
      const computedName = `${item.manufacturer || ''} ${item.model || ''}`.trim();
      if (computedName) {
        item.name = computedName;
      }
      return item;
    }).filter(item => item.name || item.reference || item.imei1 || item.serial_number);
  };

  const handleConfirmImport = async () => {
    const mappedItems = getMappedItems();
    if (mappedItems.length === 0) {
      setError('No hay elementos válidos para importar. Asigna al menos la columna Nombre o IMEI/Serie.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.post(`/backoffice/products/import-batch`, {
        username: user?.username,
        tenantId,
        items: mappedItems
      });

      if (res.data.success) {
        setResultStats(res.data.stats);
        setStep(4);
      } else {
        setError(res.data.message || 'Error durante la importación masiva.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setStep(1);
    setFile(null);
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setResultStats(null);
    setError(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center pb-5 border-b border-slate-100 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
              <FileSpreadsheet size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('Importador Inteligente de Excel')}</h3>
              <p className="text-xs font-semibold text-slate-400">{t('Tenant Activo:')} <span className="text-emerald-600 uppercase font-black">{tenantId}</span></p>
            </div>
          </div>
          <button onClick={() => { resetState(); onClose(); }} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"><X size={20} /></button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Content Body based on Step */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-2">
          {/* STEP 1: Upload File */}
          {step === 1 && (
            <div className="flex flex-col items-center justify-center p-10 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50 hover:bg-emerald-50/20 hover:border-emerald-300 transition-all text-center group cursor-pointer relative">
              <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center text-emerald-600 mb-4 group-hover:scale-110 transition-all">
                <Upload size={28} />
              </div>
              <h4 className="text-base font-bold text-slate-800 mb-1">{t('Arrastra tu archivo Excel (.xlsx) aquí')}</h4>
              <p className="text-xs font-medium text-slate-400 max-w-sm mb-4">{t('Soporta formatos .xlsx, .xls y .csv con catálogo e identificadores IMEI / Número de Serie.')}</p>
              <span className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20">{t('Seleccionar Archivo')}</span>
            </div>
          )}

          {/* STEP 2: Column Matcher */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-100 text-xs font-semibold text-emerald-900 flex justify-between items-center">
                <span>{t('Leídas')} <strong>{rawRows.length} {t('filas')}</strong> {t('y')} <strong>{headers.length} {t('columnas')}</strong> {t('en')} <em>{file?.name}</em></span>
                <span className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-black uppercase">{t('Auto-Match Activado')}</span>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-400">{t('Mapeo de Columnas (Bantos ↔ Excel)')}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {targetFields.map(field => (
                    <div key={field.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                        <span>{field.label} {field.required && <span className="text-red-500">*</span>}</span>
                        {mapping[field.key] && <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1"><Check size={12} /> {t('Detectado')}</span>}
                      </label>
                      <select
                        value={mapping[field.key] || ''}
                        onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 transition-all"
                      >
                        <option value="">{t('-- Ignorar este campo --')}</option>
                        {headers.map(h => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Preview */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-400">{t('Vista Previa (')}{getMappedItems().length} {t('registros válidos)')}</h4>
                <span className="text-xs font-bold text-slate-500">{t('Mapeadas')} {Object.values(mapping).filter(Boolean).length} {t('columnas')}</span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-60">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider sticky top-0">
                    <tr>
                      <th className="p-3">{t('Nombre')}</th>
                      <th className="p-3">{t('Modelo')}</th>
                      <th className="p-3">{t('Referencia')}</th>
                      <th className="p-3">{t('Marca')}</th>
                      <th className="p-3">{t('Precio')}</th>
                      <th className="p-3">{t('IMEI 1 / Serie')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {getMappedItems().slice(0, 5).map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{item.name || '-'}</td>
                        <td className="p-3 text-slate-700">{item.model || '-'}</td>
                        <td className="p-3 font-mono text-blue-600">{item.reference || '-'}</td>
                        <td className="p-3">{item.manufacturer || '-'}</td>
                        <td className="p-3">${item.base_value || 0}</td>
                        <td className="p-3 font-mono text-emerald-600">{item.imei1 || item.serial_number || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {getMappedItems().length > 5 && (
                <p className="text-[11px] font-semibold text-slate-400 text-center">{t('...y')} {getMappedItems().length - 5} {t('registros más listos para ser procesados.')}</p>
              )}
            </div>
          )}

          {/* STEP 4: Success Result */}
          {step === 4 && resultStats && (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 animate-in zoom-in duration-300">
                <Check size={32} />
              </div>
              <h4 className="text-xl font-black text-slate-900">{t('¡Importación Exitosa!')}</h4>
              <p className="text-xs font-semibold text-slate-500 max-w-md">{t('Los registros se guardaron exclusivamente para el tenant')} <span className="text-emerald-600 font-black uppercase">{tenantId}</span>.</p>
              
              <div className="grid grid-cols-3 gap-4 w-full pt-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-slate-900">{resultStats.productsCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('Productos')}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-emerald-600">{resultStats.devicesCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('IMEIs')}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-blue-600">{resultStats.inventoryCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('Series')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-5 border-t border-slate-100 mt-6 flex justify-between items-center">
          {step === 2 && (
            <>
              <button onClick={() => setStep(1)} className="px-6 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-wider hover:bg-slate-200 transition-all">{t('Atrás')}</button>
              <button onClick={() => setStep(3)} className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-md hover:bg-emerald-700 transition-all">{t('Ver Vista Previa')}</button>
            </>
          )}

          {step === 3 && (
            <>
              <button onClick={() => setStep(2)} className="px-6 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-wider hover:bg-slate-200 transition-all">{t('Atrás')}</button>
              <button onClick={handleConfirmImport} disabled={loading} className="px-8 py-3.5 bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 hover:scale-105 transition-all flex items-center gap-2">
                {loading ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />} {t('Confirmar e Importar (')}{getMappedItems().length})
              </button>
            </>
          )}

          {step === 4 && (
            <button onClick={() => { resetState(); onClose(); onImportSuccess(); }} className="w-full py-3.5 bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 transition-all">
              {t('Finalizar y Cerrar')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
