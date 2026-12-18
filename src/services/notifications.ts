import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Medicine, Appointment } from '../types';
import {
  resolveMedicineFrequency,
  getNextMedicineOccurrences,
  getTodayDateString,
  parseYMDToLocalDate,
} from '../utils/helpers';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NotificationService = {
  async init(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') return false;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('medgama-reminders', {
          name: 'Lembretes de Doses (MEDgama)',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 300, 200, 300],
          lightColor: '#0284C7',
          sound: 'default',
        });

        await Notifications.setNotificationChannelAsync('medgama-stock', {
          name: 'Alertas de Estoque & Farmácia (MEDgama)',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#EF4444',
          sound: 'default',
        });

        await Notifications.setNotificationChannelAsync('medgama-agenda', {
          name: 'Agenda de Consultas e Exames (MEDgama)',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 200, 100, 200],
          lightColor: '#7C3AED',
          sound: 'default',
        });
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      return finalStatus === 'granted';
    } catch (e) {
      console.warn('Erro ao inicializar notificações:', e);
      return false;
    }
  },

  async scheduleMedicine(medicine: Medicine): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      if (!medicine.active) return;

      const freq = resolveMedicineFrequency(medicine);
      const now = new Date();

      for (const timeStr of medicine.schedules) {
        const [hStr, mStr] = timeStr.split(':');
        const hour = parseInt(hStr, 10);
        const minute = parseInt(mStr, 10);

        if (isNaN(hour) || isNaN(minute)) continue;

        if (freq === 'weekly' || freq === 'monthly' || freq === 'quarterly') {
          // Agenda as próximas ocorrências exatas conforme data de início e ciclo
          const occCount = freq === 'weekly' ? 8 : freq === 'monthly' ? 6 : 4;
          const nextDates = getNextMedicineOccurrences(medicine, occCount, getTodayDateString());

          for (const dateStr of nextDates) {
            const parsed = parseYMDToLocalDate(dateStr);
            if (!parsed) continue;
            const triggerDate = new Date(
              parsed.getFullYear(),
              parsed.getMonth(),
              parsed.getDate(),
              hour,
              minute,
              0
            );
            if (triggerDate <= now) continue;

            await Notifications.scheduleNotificationAsync({
              content: {
                title: `💊 MEDgama: Hora de ${medicine.name}`,
                body: `Dose: ${medicine.doseQuantity || 1} ${medicine.unit} (${medicine.dosage}). ${
                  medicine.instructions ? medicine.instructions : ''
                }`,
                sound: 'default',
                data: {
                  medicineId: medicine.id,
                  medicineName: medicine.name,
                  time: timeStr,
                  date: dateStr,
                },
              },
              trigger: {
                date: triggerDate,
                channelId: 'medgama-reminders',
              },
            });
          }
          continue;
        }

        // Frequência diária ou intervalada (ciclo de 24h)
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `💊 MEDgama: Hora de ${medicine.name}`,
            body: `Dose: ${medicine.doseQuantity || 1} ${medicine.unit} (${medicine.dosage}). ${
              medicine.instructions ? medicine.instructions : ''
            }`,
            sound: 'default',
            data: {
              medicineId: medicine.id,
              medicineName: medicine.name,
              time: timeStr,
            },
          },
          trigger: {
            hour,
            minute,
            repeats: true,
            channelId: 'medgama-reminders',
          },
        });
      }
    } catch (e) {
      console.warn(`Erro ao agendar lembrete para ${medicine.name}:`, e);
    }
  },

  // Agendamento inteligente para Consultas e Exames (24h e 2h antes)
  async scheduleAppointment(app: Appointment): Promise<void> {
    if (Platform.OS === 'web' || app.completed) return;

    try {
      const [year, month, day] = app.date.split('-').map(Number);
      const [hour, minute] = app.time.split(':').map(Number);
      const appDateTime = new Date(year, month - 1, day, hour, minute);
      const now = new Date();

      const typeLabel = app.type === 'consultation' ? 'Consulta' : 'Exame';

      // 24 horas antes
      if (app.notify24h) {
        const trigger24h = new Date(appDateTime.getTime() - 24 * 60 * 60 * 1000);
        if (trigger24h > now) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `📅 MEDgama: ${typeLabel} amanhã!`,
              body: `${app.title} às ${app.time} em ${app.location}.${app.prepNotes ? ` Preparo: ${app.prepNotes}` : ''}`,
              sound: 'default',
              data: { appointmentId: app.id, type: '24h' },
            },
            trigger: {
              date: trigger24h,
              channelId: 'medgama-agenda',
            },
          });
        }
      }

      // 2 horas antes
      if (app.notify2h) {
        const trigger2h = new Date(appDateTime.getTime() - 2 * 60 * 60 * 1000);
        if (trigger2h > now) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `⏰ MEDgama: ${typeLabel} em 2 horas!`,
              body: `${app.title} às ${app.time} no local: ${app.location}. Não esqueça seus documentos/cartão SUS!`,
              sound: 'default',
              data: { appointmentId: app.id, type: '2h' },
            },
            trigger: {
              date: trigger2h,
              channelId: 'medgama-agenda',
            },
          });
        }
      }
    } catch (e) {
      console.warn(`Erro ao agendar notificação de consulta/exame:`, e);
    }
  },

  async rescheduleAll(medicines: Medicine[], appointments: Appointment[] = []): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const med of medicines) {
        if (med.active) {
          await this.scheduleMedicine(med);
        }
      }
      for (const app of appointments) {
        if (!app.completed) {
          await this.scheduleAppointment(app);
        }
      }
    } catch (e) {
      console.warn('Erro ao reagendar notificações:', e);
    }
  },

  async notifyLowStock(medicine: Medicine): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `⚠️ Estoque Baixo: ${medicine.name}`,
          body: `Atenção! Restam apenas ${medicine.currentStock} ${medicine.unit} no MEDgama. Providencie a compra ou retirada no SUS para não interromper seu tratamento.`,
          sound: 'default',
          data: {
            medicineId: medicine.id,
            action: 'low_stock',
          },
        },
        trigger: {
          channelId: 'medgama-stock',
        },
      });
    } catch (e) {
      console.warn('Erro ao notificar estoque baixo:', e);
    }
  },

  async notifySusDispenseDue(medicine: Medicine, daysLeft: number): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `🏥 MEDgama: Prazo de Retirada na Farmácia/SUS`,
          body: `${medicine.name} estará disponível para retirada em ${daysLeft} dias (${medicine.nextDispenseDate}). Lembre-se de levar receita e documento.`,
          sound: 'default',
          data: {
            medicineId: medicine.id,
            action: 'sus_due',
          },
        },
        trigger: {
          channelId: 'medgama-stock',
        },
      });
    } catch (e) {
      console.warn('Erro ao notificar prazo SUS:', e);
    }
  },

  async sendTestNotification(): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '💊 MEDgama - Notificação Ativa',
          body: 'Alarmes de doses e agenda de saúde sincronizados com sucesso!',
          sound: 'default',
        },
        trigger: {
          channelId: 'medgama-reminders',
        },
      });
    } catch (e) {
      console.warn('Erro ao disparar notificação de teste:', e);
    }
  },
};
