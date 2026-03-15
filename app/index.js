import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, SafeAreaView, Alert, ScrollView, Share, Switch, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function App() {
  const [producto, setProducto] = useState('');
  const [costo, setCosto] = useState('');
  const [unidades, setUnidades] = useState('');
  const [porcentaje, setPorcentaje] = useState(50);
  const [moneda, setMoneda] = useState('$'); // Nueva: '$' o 'Bs'
  const [esManual, setEsManual] = useState(false);
  const [listaHoy, setListaHoy] = useState([]);
  const [historial, setHistorial] = useState([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [itemEditando, setItemEditando] = useState(null);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const hoyGuardado = await AsyncStorage.getItem('listaHoy');
        const historialGuardado = await AsyncStorage.getItem('historial');
        if (hoyGuardado) setListaHoy(JSON.parse(hoyGuardado));
        if (historialGuardado) setHistorial(JSON.parse(historialGuardado));
      } catch (e) { console.error(e); }
    };
    cargarDatos();
  }, []);

  useEffect(() => {
    const guardar = async () => {
      try {
        await AsyncStorage.setItem('listaHoy', JSON.stringify(listaHoy));
        await AsyncStorage.setItem('historial', JSON.stringify(historial));
      } catch (e) { console.error(e); }
    };
    guardar();
  }, [listaHoy, historial]);

  const calcularValores = (name, cost, units, perc, manual, curr) => {
    const c = parseFloat(cost) || 0;
    const u = parseInt(units) || 0;
    const p = parseFloat(perc) || 0; 

    const formatoMoneda = curr === 'Bs' ? 'Bs ' : '$ ';

    if (manual) {
      return { nombre: name, costoTotalBulto: 0, gananciaTotal: 0, precioUnidad: c, esManual: true, porcentajeUsado: 0, moneda: formatoMoneda };
    } else {
      let pUnidad, gTotal, cUnidad, bultoTxt = "";
      
      // Si el porcentaje es 100, para evitar división por cero, usamos el doble del costo
      const factorMargen = p === 100 ? 0.5 : (100 - p) / 100;

      if (u > 0) {
        cUnidad = c / u;
        pUnidad = cUnidad / factorMargen;
        const precioVentaTotal = c / factorMargen;
        gTotal = precioVentaTotal - c;
        bultoTxt = ` [${u} unid.]`;
      } else {
        pUnidad = c / factorMargen;
        gTotal = pUnidad - c;
      }

      return { 
        nombre: name + bultoTxt, 
        costoTotalBulto: c, 
        gananciaTotal: gTotal, 
        precioUnidad: pUnidad, 
        esManual: false, 
        porcentajeUsado: p, 
        moneda: formatoMoneda 
      };
    }
  };

  const agregarItem = () => {
    if (!producto || !costo) return;
    const nuevo = { ...calcularValores(producto, costo, unidades, porcentaje, esManual, moneda), id: Date.now().toString() };
    setListaHoy([nuevo, ...listaHoy]);
    setProducto(''); setCosto(''); setUnidades('');
  };

  const abrirEditor = (item) => {
    let nombreLimpio = item.nombre.split(' [')[0];
    setItemEditando({ 
      ...item, 
      nombreBase: nombreLimpio, 
      costoEdit: item.esManual ? item.precioUnidad.toString() : item.costoTotalBulto.toString(),
      unidadesEdit: item.nombre.includes('[') ? item.nombre.match(/\d+/)[0] : '',
      porcentajeEdit: item.porcentajeUsado || 50,
      monedaEdit: item.moneda || '$'
    });
    setModalVisible(true);
  };

  const guardarEdicion = () => {
    if (!itemEditando) return;
    const actualizado = calcularValores(
      itemEditando.nombreBase, 
      itemEditando.costoEdit, 
      itemEditando.unidadesEdit, 
      itemEditando.porcentajeEdit, 
      itemEditando.esManual,
      itemEditando.monedaEdit
    );
    setListaHoy(listaHoy.map(i => i.id === itemEditando.id ? { ...actualizado, id: i.id } : i));
    setModalVisible(false);
    setItemEditando(null);
  };

  const SelectorPorcentaje = ({ valorActual, alCambiar }) => (
    <View style={styles.rowPerc}>
      <Text style={styles.txtG}>Ganancia:</Text>
      {[10, 20, 30].map(v => (
        <TouchableOpacity 
          key={v} 
          style={[styles.btnP, valorActual === v && styles.btnPActive]} 
          onPress={() => alCambiar(v)}
        >
          <Text style={{color: valorActual === v ? '#fff' : '#8B4513', fontSize: 13, fontWeight: 'bold'}}>
            {v}%
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
  const SelectorMoneda = ({ valorActual, alCambiar }) => (
    <View style={styles.rowMoneda}>
      {['$', 'Bs'].map(m => (
        <TouchableOpacity key={m} style={[styles.btnM, valorActual === m && styles.btnMActive]} onPress={() => alCambiar(m)}>
          <Text style={{color: valorActual === m ? '#fff' : '#8B4513', fontWeight: 'bold'}}>{m}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View><Text style={styles.title}>Libreta de Mamá ✍️</Text></View>
        <TouchableOpacity 
          onPress={() => Share.share({ 
            message: `📋 *LISTA DE PRECIOS DE MAMÁ*\n\n` + listaHoy.map(i => `🔹 ${i.nombre}: ${i.moneda}${i.precioUnidad.toFixed(2)}`).join('\n') 
          })} 
          style={styles.btnShare}
        >
          <Text style={{fontSize: 20}}>📤</Text>
        </TouchableOpacity>
      </View>

      <View style={{height: 70}}>
        <ScrollView horizontal style={styles.scrollH} showsHorizontalScrollIndicator={false}>
          {historial.map(h => (
            <View key={h.id} style={styles.historialWrapper}>
              <TouchableOpacity style={styles.cardH} onPress={() => setListaHoy(h.productos)}><Text style={styles.txtH}>{h.fecha}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.btnX} onPress={() => setHistorial(historial.filter(item => item.id !== h.id))}><Text style={{color: 'white', fontSize: 10}}>✕</Text></TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.cardMain}>
        <View style={styles.rowTop}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
            <Switch value={esManual} onValueChange={setEsManual} trackColor={{ false: "#DEB887", true: "#8B4513" }} />
            <Text style={styles.switchLabel}>{esManual ? "Modo Manual" : "Calculadora"}</Text>
          </View>
          <SelectorMoneda valorActual={moneda} alCambiar={setMoneda} />
        </View>

        <TextInput style={styles.inputLargo} placeholder="Producto..." placeholderTextColor="#999" value={producto} onChangeText={setProducto}/>
        <View style={styles.row}>
          <TextInput style={[styles.input, {flex: 2}]} placeholder={esManual ? `Precio ${moneda}` : `Costo ${moneda}`} placeholderTextColor="#999" keyboardType="numeric" value={costo} onChangeText={setCosto}/>
          {!esManual && <TextInput style={[styles.input, {flex: 1}]} placeholder="U." placeholderTextColor="#999" keyboardType="numeric" value={unidades} onChangeText={setUnidades}/>}
          <TouchableOpacity style={styles.btnAnotar} onPress={agregarItem}><Text style={{color:'#fff', fontWeight:'bold'}}>ANOTAR</Text></TouchableOpacity>
        </View>
        {!esManual && <SelectorPorcentaje valorActual={porcentaje} alCambiar={setPorcentaje} />}
      </View>

      <FlatList
        data={listaHoy}
        contentContainerStyle={{ paddingBottom: 120 }}
        keyExtractor={item => item.id}
        renderItem={({item}) => (
          <View style={styles.item}>
            <View style={{flex: 1}}>
              <Text style={styles.itemTitle}>{item.nombre}</Text>
              {!item.esManual && <Text style={styles.itemDetalle}>Costo: {item.moneda}{item.costoTotalBulto.toFixed(2)} ({item.porcentajeUsado}%)</Text>}
              <View style={styles.rowBtns}>
                <TouchableOpacity onPress={() => setListaHoy(listaHoy.filter(i => i.id !== item.id))}><Text style={styles.btnBorrarTxt}>✖ Borrar</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => abrirEditor(item)} style={{marginLeft: 20}}><Text style={styles.btnEditTxt}>✎ Editar</Text></TouchableOpacity>
              </View>
            </View>
            <View style={{alignItems: 'flex-end'}}>
              <Text style={styles.itemPrecio}>{item.moneda}{item.precioUnidad.toFixed(2)}</Text>
              {!item.esManual && <Text style={styles.itemGanancia}>Gana: {item.moneda}{item.gananciaTotal.toFixed(2)}</Text>}
            </View>
          </View>
        )}
      />

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15}}>
              <Text style={styles.modalTitle}>Editar Producto</Text>
              <SelectorMoneda valorActual={itemEditando?.monedaEdit} alCambiar={(m) => setItemEditando({...itemEditando, monedaEdit: m})} />
            </View>
            
            <Text style={styles.miniLabel}>Nombre:</Text>
            <TextInput style={styles.inputLargo} value={itemEditando?.nombreBase || ''} onChangeText={(t) => setItemEditando({...itemEditando, nombreBase: t})}/>

            <Text style={styles.miniLabel}>{itemEditando?.esManual ? "Precio Venta:" : "Costo de Compra:"}</Text>
            <TextInput style={styles.inputLargo} keyboardType="numeric" value={itemEditando?.costoEdit || ''} onChangeText={(t) => setItemEditando({...itemEditando, costoEdit: t})}/>

            {!itemEditando?.esManual && (
              <>
                <Text style={styles.miniLabel}>Unidades:</Text>
                <TextInput style={styles.inputLargo} keyboardType="numeric" value={itemEditando?.unidadesEdit || ''} onChangeText={(t) => setItemEditando({...itemEditando, unidadesEdit: t})}/>
                <SelectorPorcentaje valorActual={itemEditando?.porcentajeEdit} alCambiar={(v) => setItemEditando({...itemEditando, porcentajeEdit: v})} />
              </>
            )}

            <View style={styles.modalRow}>
              <TouchableOpacity style={styles.btnCancel} onPress={() => {setModalVisible(false); setItemEditando(null);}}><Text style={{color: '#666'}}>Cerrar</Text></TouchableOpacity>
              <TouchableOpacity style={styles.btnUpdate} onPress={guardarEdicion}><Text style={{color: '#fff', fontWeight: 'bold'}}>Actualizar</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {listaHoy.length > 0 && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.btnSave} onPress={() => {
            setHistorial([{id: Date.now().toString(), fecha: new Date().toLocaleDateString(), productos: [...listaHoy]}, ...historial]);
            setListaHoy([]);
          }}>
            <Text style={styles.btnSaveTxt}>GUARDAR DÍA 📁</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDF5E6', paddingTop: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#5D4037' },
  btnShare: { padding: 10, backgroundColor: '#fff', borderRadius: 12, elevation: 3 },
  scrollH: { paddingLeft: 20 },
  historialWrapper: { position: 'relative', marginRight: 15, paddingVertical: 10 },
  cardH: { backgroundColor: '#fff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#DEB887', minWidth: 80, alignItems: 'center' },
  btnX: { position: 'absolute', top: 2, right: -5, backgroundColor: '#cc0000', width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  cardMain: { backgroundColor: '#fff', marginHorizontal: 15, padding: 18, borderRadius: 20, elevation: 5, borderLeftWidth: 8, borderLeftColor: '#8B4513', marginBottom: 10 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  switchLabel: { fontSize: 11, fontWeight: 'bold', color: '#8B4513' },
  rowMoneda: { flexDirection: 'row', backgroundColor: '#FDF5E6', borderRadius: 10, padding: 2 },
  btnM: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnMActive: { backgroundColor: '#8B4513' },
  inputLargo: { borderBottomWidth: 1, borderColor: '#DEB887', marginBottom: 15, fontSize: 18, padding: 5, color: '#333' },
  input: { borderBottomWidth: 1, borderColor: '#DEB887', padding: 5, fontSize: 16, color: '#333' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  btnAnotar: { backgroundColor: '#8B4513', padding: 12, borderRadius: 10 },
  txtG: { color: '#8B4513', fontSize: 11, fontWeight: 'bold' },
  item: { flexDirection: 'row', padding: 18, borderBottomWidth: 1, borderBottomColor: '#ADD8E6', marginHorizontal: 15 },
  itemTitle: { fontSize: 17, color: '#333', fontWeight: 'bold' },
  itemPrecio: { fontSize: 22, fontWeight: 'bold', color: '#2E7D32' },
  itemDetalle: { fontSize: 11, color: '#666', marginTop: 2 },
  itemGanancia: { fontSize: 11, color: '#2E7D32', fontWeight: 'bold', marginTop: 2 },
  rowBtns: { flexDirection: 'row', marginTop: 8 },
  btnBorrarTxt: { color: '#cc0000', fontSize: 11 },
  btnEditTxt: { color: '#8B4513', fontSize: 11, fontWeight: 'bold' },
  footer: { position: 'absolute', bottom: 50, left: 0, right: 0, alignItems: 'center' },
  btnSave: { backgroundColor: '#5D4037', width: '90%', padding: 18, borderRadius: 15 },
  btnSaveTxt: { color:'#fff', fontWeight:'bold', fontSize: 16, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center' },
  modalContent: { backgroundColor: '#fff', margin: 20, padding: 25, borderRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#5D4037' },
  miniLabel: { fontSize: 11, color: '#8B4513', fontWeight: 'bold' },
  modalRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 15, marginTop: 20 },
  btnCancel: { padding: 12 },
  btnUpdate: { backgroundColor: '#8B4513', padding: 12, borderRadius: 10 },
  rowPerc: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginTop: 15, 
    alignItems: 'center', 
    width: '100%' 
  },
  btnP: { 
    paddingVertical: 8, 
    paddingHorizontal: 15, 
    minWidth: 60, // Un poco más anchos para que sean fáciles de tocar
    alignItems: 'center', 
    borderRadius: 10, 
    borderWidth: 1, 
    borderColor: '#DEB887',
    backgroundColor: '#fff' 
  },
  btnPActive: { 
    backgroundColor: '#8B4513', 
    borderColor: '#8B4513' 
  },
});