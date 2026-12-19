const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
/**
 * data: {
  created_at: '2024-10-14T11:05:13.000000Z',
  created_by: 'https://api.calendly.com/users/52d268fa-0606-4e97-91f4-8be471bc02e9',
  event: 'invitee.created',
  payload: {
    cancel_url: 'https://calendly.com/cancellations/cf196b9c-a211-4484-b6a0-4b18158bce42',
    created_at: '2024-10-14T11:05:13.216817Z',
    email: 'jane.doe@example.com',
    event: 'https://api.calendly.com/scheduled_events/0192d483-8450-43e5-937d-76afe4687063',
    first_name: null,
    invitee_scheduled_by: null,
    last_name: null,
    name: 'Jane Doe',
    new_invitee: null,
    no_show: null,
    old_invitee: null,
    payment: null,
    questions_and_answers: [],
    reconfirmation: null,
    reschedule_url: 'https://calendly.com/reschedulings/cf196b9c-a211-4484-b6a0-4b18158bce42',
    rescheduled: false,
    routing_form_submission: null,
    scheduled_event: {
      created_at: '2024-10-14T11:05:13.205691Z',
      end_time: '2024-10-21T18:30:00.000000Z',
      event_guests: [],
      event_memberships: [Array],
      event_type: 'https://api.calendly.com/event_types/f7ba37c0-2220-48e4-87a6-8e7fab2a9d04',
      invitees_counter: [Object],
      location: [Object],
      meeting_notes_html: null,
      meeting_notes_plain: null,
      name: '30 Minute Meeting',
      start_time: '2024-10-21T18:00:00.000000Z',
      status: 'active',
      updated_at: '2024-10-14T11:05:13.205691Z',
      uri: 'https://api.calendly.com/scheduled_events/0192d483-8450-43e5-937d-76afe4687063'
    },
    scheduling_method: null,
    status: 'active',
    text_reminder_number: null,
    timezone: 'Asia/Dhaka',
    tracking: {
      utm_campaign: null,
      utm_source: null,
      utm_medium: null,
      utm_content: null,
      utm_term: null,
      salesforce_uuid: null
    },
    updated_at: '2024-10-14T11:05:13.216817Z',
    uri: 'https://api.calendly.com/scheduled_events/0192d483-8450-43e5-937d-76afe4687063/invitees/cf196b9c-a211-4484-b6a0-4b18158bce42'
  }
}
 */
router.post('/', async (req, res) => {
  try {
    const data = req.body;

    // format data based on Event schema
    const formatData = {
      name: data.payload.name,
      email: data.payload.email,
      eventName: data.payload.scheduled_event.name,
      status: data.payload.status,
      startTime: data.payload.scheduled_event.start_time,
      endTime: data.payload.scheduled_event.end_time,
    };

    const newEvent = new Event(formatData);
    await newEvent.save();

    // send a response
    res.status(200).json({ message: 'Event created successfully' });
  } catch (error) {
    console.log('🚀 ~ app.post ~ error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
