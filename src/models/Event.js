const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    default: () => new mongoose.Types.ObjectId()
  },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 30 },
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 1 },
  perks: { type: [String], default: [] },
  saleStart: { type: Date },
  saleEnd: { type: Date },
  theme: {
    bg:{
      type:String,
      default:"#ffffff"
    },
    color: {
      type:String,
      default:"#000000"
    }
  }
}, { _id: false });

const EventSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Types.ObjectId,
    required: true,
    ref: 'User'
  },

  // Basic Info
  title: {
    type: String,
    trim: true,
    minlength: 3,
    maxlength: 50,
    required: function() { return this.status !== 'draft'; }
  },
  description: {
    type: String,
    trim: true,
    minlength: 50,
    maxlength: 1000,
    required: function() { return this.status !== 'draft'; }
  },
  allowedAge: {
    type: String,
    enum: ['all', '+9', '+13', '+15', '+18', '+21'],
    default: 'all'
  },
  targetAudience: { type: [String], default: [] },
  category: { 
    type: String, 
    required: function() { return this.status !== 'draft'; }
  },
  keywords: { type: [String], default: [] },
  maxCapacity: {
    type: Number,
    default: 100,
    min: 10
  },

  // Location
  venueName: {
    type: String,
    required: function() { return this.status !== 'draft'; }
  },
  country: {
    type: String,
    required: function() { return this.status !== 'draft'; }
  },
  city: {
    type: String,
    required: function() { return this.status !== 'draft'; }
  },
  address: {
    type: String,
    trim: true,
    required: function() { return this.status !== 'draft'; }
  },
  coordinates: {
    lat: Number,
    lng: Number
  },
  // Dates
  date: {
    type: Date,
    required: function() { return this.status !== 'draft'; }
  },
  startTime:{
    type: String,
    required: function() { return this.status !== 'draft'; }
  },
  endTime: {
    type: String,
    required: function() { return this.status !== 'draft'; }
  },
  timeZone: {
    type: String,
    default: 'UTC',
    required: function() { return this.status !== 'draft'; }
  },

  // Media
  banner: {
    url:{
      type:String,
      default:'event.png'
    },
    public_id:{
      type:String,
      default:""
    }
  },
  gallery: [
    {
      url:{
      type:String,
      default:'event.png'
      },
      public_id:{
        type:String,
        default:""
      },
      type:{
        type:String,
        default:""
      },
      poster:String
    }
  ],
  videoPreview: { type: String, default: null },

  // Tickets
  tickets: { type: [ticketSchema], default: [] },

  // Extra
  speakersArtists: [{
    name: String,
    photo: String,
    role: String
  }],
  interestedUsers: [{ type: mongoose.Types.ObjectId, ref: 'User' }],
  reviews: [{ type: mongoose.Types.ObjectId, ref: 'Review' }],

  // Status
  status: {
    type: String,
    enum: ['process', 'rejected', 'published', 'canceled', 'draft'],
    default: 'draft'
  },
  draftStep: { type: Number, default: 1 }

}, { timestamps: true });


module.exports = mongoose.model('Event', EventSchema);
